const config = require('../config/env');
const { Notification } = require('../models/Notification');
const { normalizeWhatsAppNumber } = require('../middleware/validate');

let watiChannelCache = { fetchedAt: 0, info: null };
const WATI_CHANNEL_CACHE_TTL_MS = 60 * 1000;

function detectActiveProvider() {
    const requested = config.whatsapp.provider;
    const hasWati = Boolean(config.whatsapp.wati.endpoint && config.whatsapp.wati.accessToken);
    const hasMeta = Boolean(config.whatsapp.meta.accessToken && config.whatsapp.meta.phoneNumberId);
    const hasTwilio = Boolean(
        config.whatsapp.twilio.accountSid &&
        config.whatsapp.twilio.authToken &&
        config.whatsapp.twilio.from
    );
    const hasUltraMsg = Boolean(config.whatsapp.ultramsg.instanceId && config.whatsapp.ultramsg.token);
    const hasWebhook = Boolean(config.whatsapp.webhook.url);

    if (requested === 'wati' && hasWati) return 'WATI';
    if (requested === 'meta' && hasMeta) return 'META_CLOUD_API';
    if (requested === 'twilio' && hasTwilio) return 'TWILIO';
    if (requested === 'ultramsg' && hasUltraMsg) return 'ULTRAMSG';
    if (requested === 'webhook' && hasWebhook) return 'WEBHOOK';
    if (requested === 'link') return 'WHATSAPP_LINK';

    if (hasWati) return 'WATI';
    if (hasMeta) return 'META_CLOUD_API';
    if (hasTwilio) return 'TWILIO';
    if (hasUltraMsg) return 'ULTRAMSG';
    if (hasWebhook) return 'WEBHOOK';
    return 'WHATSAPP_LINK';
}

async function getWatiChannelInfo(forceRefresh = false) {
    const now = Date.now();
    if (!forceRefresh && watiChannelCache.info && now - watiChannelCache.fetchedAt < WATI_CHANNEL_CACHE_TTL_MS) {
        return watiChannelCache.info;
    }

    const { endpoint, accessToken, channelNumber } = config.whatsapp.wati;
    if (!endpoint || !accessToken) return null;

    try {
        const res = await fetch(`${endpoint}/channels`, {
            headers: {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json'
            }
        });
        if (!res.ok) return watiChannelCache.info;
        const data = await res.json().catch(() => ({}));
        const channels = Array.isArray(data.channels) ? data.channels : [];
        const liveChannel = channels.find((c) => !c.is_sandbox);
        const sandboxChannel = channels.find((c) => c.is_sandbox);

        const active = liveChannel || sandboxChannel || null;
        const info = active
            ? {
                  isSandbox: Boolean(active.is_sandbox),
                  name: active.name || '',
                  phoneNumber: active.phone_number || '',
                  targetPrefix: active.target_prefix || (active.is_sandbox ? 'sandbox' : ''),
                  configuredChannel: channelNumber || ''
              }
            : null;

        watiChannelCache = { fetchedAt: now, info };
        return info;
    } catch {
        return watiChannelCache.info;
    }
}

function getWhatsAppConfigStatus() {
    const activeProvider = detectActiveProvider();
    const isAutomated = activeProvider !== 'WHATSAPP_LINK';
    const cached = watiChannelCache.info;

    let description =
        'WhatsApp Alert Engine active in Direct Link & Audit Log mode. Add WATI, Meta Cloud API, Twilio, UltraMsg, or Webhook credentials in .env for hands-free background WhatsApp delivery.';

    if (activeProvider === 'WATI') {
        if (cached && cached.isSandbox) {
            description = `Connected to WATI Sandbox (+${cached.phoneNumber}). Each seller WhatsApp number must join the WATI Sandbox by sending your join code to +${cached.phoneNumber} on WhatsApp (or connect a live WhatsApp number in WATI).`;
        } else {
            description = 'Automated background WhatsApp dispatch active via WATI API v3 (auto-detects Sandbox & Live channels).';
        }
    } else if (isAutomated) {
        description = `Automated background WhatsApp dispatch active via ${activeProvider}.`;
    }

    return {
        activeProvider,
        isAutomated,
        watiChannel: cached || null,
        description
    };
}

function cleanTemplateParam(value, maxLen = 500) {
    return String(value ?? '')
        .replace(/[\r\n\t]+/g, ' | ')
        .replace(/\s{2,}/g, ' ')
        .trim()
        .slice(0, maxLen);
}

function buildOrderWhatsAppMessage(shopOrder) {
    const itemsLines = shopOrder.items
        .map((item, idx) => {
            const spec = [item.metal, item.carat].filter(Boolean).join(' • ');
            return `${idx + 1}. ${item.title}${spec ? ` (${spec})` : ''} × ${item.qty} — $${(item.price * item.qty).toLocaleString()}`;
        })
        .join('\n');

    const dateStr = new Date(shopOrder.createdAt || Date.now()).toLocaleString('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short'
    });

    return [
        `✨ *ÉTERNELLE GEMS — NEW ORDER ALERT* ✨`,
        ``,
        `🏪 *Shop:* ${shopOrder.shopName}`,
        `📦 *Sub-Order:* ${shopOrder.subOrderNumber}`,
        `🧾 *Master Order:* ${shopOrder.orderNumber}`,
        `📅 *Placed:* ${dateStr}`,
        ``,
        `👤 *Buyer Details*`,
        `• Name: ${shopOrder.buyerName}`,
        `• Phone: ${shopOrder.buyerPhone}`,
        `• Email: ${shopOrder.buyerEmail}`,
        `• Delivery Address: ${shopOrder.shippingAddress}`,
        shopOrder.notes ? `• Buyer Note: ${shopOrder.notes}` : null,
        ``,
        `💎 *Ordered Pieces*`,
        itemsLines,
        ``,
        `💰 *Financial Summary*`,
        `• Order Gross: $${shopOrder.grossAmount.toLocaleString()}`,
        `• Platform Fee (${shopOrder.commissionRate}%): -$${shopOrder.commissionFee.toLocaleString()}`,
        `• *Your Net Payout: $${shopOrder.netPayout.toLocaleString()}*`,
        ``,
        `Please sign in to your Éternelle Seller Dashboard to confirm and dispatch this order.`
    ]
        .filter((line) => line !== null)
        .join('\n');
}

function buildWaMeLink(digits, messageText) {
    return `https://wa.me/${digits}?text=${encodeURIComponent(messageText)}`;
}

async function sendWatiTextMessage(target, messageText) {
    const { endpoint, accessToken } = config.whatsapp.wati;

    const response = await fetch(`${endpoint}/conversations/messages/text`, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            target,
            text: messageText,
            is_bot: true
        })
    });

    const data = await response.json().catch(() => ({}));
    const failed =
        !response.ok ||
        data?.ok === false ||
        data?.result === false ||
        Boolean(data?.error) ||
        (Array.isArray(data?.errors) && data.errors.length > 0);

    if (failed) {
        const err = new Error(
            String(
                data?.error?.message ||
                    data?.error ||
                    data?.message ||
                    data?.info ||
                    `WATI text API HTTP ${response.status}`
            )
        );
        err.watiCode = data?.code || null;
        throw err;
    }

    return {
        providerMessageId: String(
            data?.id || data?.message?.id || data?.local_message_id || data?.ticketId || 'wati_text_ok'
        ),
        raw: data
    };
}

async function sendWatiTemplateMessage(digits, templateName, customParams, broadcastName, channelName = '') {
    const { endpoint, accessToken } = config.whatsapp.wati;

    const payload = {
        template_name: templateName,
        broadcast_name: broadcastName || `eternelle_${Date.now()}`,
        recipients: [
            {
                phone_number: digits,
                custom_params: customParams.map((p) => ({
                    name: p.name,
                    value: cleanTemplateParam(p.value)
                }))
            }
        ]
    };

    if (channelName) {
        payload.channel = channelName;
    }

    const response = await fetch(`${endpoint}/messageTemplates/send`, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
    });

    const data = await response.json().catch(() => ({}));
    const invalidList = Array.isArray(data?.invalid_recipients)
        ? data.invalid_recipients
        : Array.isArray(data?.errors)
            ? data.errors
            : [];
    const failed =
        !response.ok ||
        data?.ok === false ||
        data?.result === false ||
        Boolean(data?.error) ||
        invalidList.length > 0;

    if (failed) {
        const err = new Error(
            String(
                data?.error?.message ||
                    data?.error ||
                    data?.message ||
                    data?.info ||
                    (invalidList.length ? `Invalid recipient/params: ${JSON.stringify(invalidList)}` : '') ||
                    `WATI template API HTTP ${response.status}`
            )
        );
        err.watiCode = data?.code || null;
        throw err;
    }

    return {
        providerMessageId: String(
            data?.id ||
                data?.broadcast_id ||
                data?.request_id ||
                data?.results?.[0]?.local_message_id ||
                `wati_tpl_${templateName}`
        ),
        raw: data
    };
}

function buildWatiTemplateParams(templateName, metadata, messageText) {
    if (templateName === 'shopify_default_order_complete_v5') {
        const summary = metadata.itemsSummary
            ? `${metadata.subOrderNumber || 'NEW ORDER'} | Total: $${Number(metadata.grossAmount || 0).toLocaleString()} (Net: $${Number(metadata.netPayout || 0).toLocaleString()}) | Items: ${metadata.itemsSummary} | Buyer: ${metadata.buyerName || 'Customer'} (${metadata.buyerPhone || ''}) | Address: ${metadata.shippingAddress || ''}`
            : cleanTemplateParam(messageText, 450);

        return [
            { name: 'name', value: metadata.sellerName || metadata.shopName || 'Seller' },
            { name: 'shop_name', value: metadata.shopName || 'Éternelle Gems' },
            { name: 'shop_whatsapp_url', value: config.clientOrigin || 'http://localhost:8080' },
            { name: 'order_number', value: summary },
            { name: 'order_status_url', value: config.clientOrigin || 'http://localhost:8080' }
        ];
    }

    if (['welcome_wati_v3', 'welcome_wati_v4', 'default_welcome_v2'].includes(templateName)) {
        return [{ name: 'name', value: metadata.sellerName || metadata.shopName || 'Seller' }];
    }

    return [
        { name: 'name', value: metadata.sellerName || metadata.shopName || 'Seller' },
        { name: 'shop_name', value: metadata.shopName || 'Éternelle Gems' },
        { name: 'order_number', value: metadata.orderNumber || '' },
        { name: 'sub_order_number', value: metadata.subOrderNumber || '' },
        { name: 'buyer_name', value: metadata.buyerName || '' },
        { name: 'buyer_phone', value: metadata.buyerPhone || '' },
        { name: 'buyer_email', value: metadata.buyerEmail || '' },
        { name: 'delivery_address', value: metadata.shippingAddress || '' },
        { name: 'items', value: metadata.itemsSummary || '' },
        { name: 'total', value: `$${Number(metadata.grossAmount || 0).toLocaleString()}` },
        { name: 'net_payout', value: `$${Number(metadata.netPayout || 0).toLocaleString()}` },
        { name: 'message', value: cleanTemplateParam(messageText, 800) }
    ];
}

async function dispatchViaWati(digits, messageText, metadata = {}) {
    const { templateName, fallbackTemplateName, channelNumber } = config.whatsapp.wati;
    const channelInfo = await getWatiChannelInfo();
    const isSandbox = Boolean(channelInfo && channelInfo.isSandbox);

    // 1. WATI Sandbox channel mode: uses `sandbox:<digits>` target prefix on /conversations/messages/text
    if (isSandbox) {
        const prefix = channelInfo.targetPrefix || 'sandbox';
        const sandboxTarget = `${prefix}:${digits}`;
        try {
            const textRes = await sendWatiTextMessage(sandboxTarget, messageText);
            return { providerMessageId: textRes.providerMessageId, mode: 'WATI_SANDBOX' };
        } catch (err) {
            if (err.watiCode === 8002 || String(err.message).includes('SANDBOX_NOT_JOINED')) {
                const sbPhone = channelInfo.phoneNumber ? `+${channelInfo.phoneNumber}` : 'your WATI Sandbox number';
                throw new Error(
                    `+${digits} has not joined the WATI Sandbox yet. Send your WATI Sandbox join message on WhatsApp to ${sbPhone} (shown in your WATI Dashboard -> Sandbox), then resend.`
                );
            }
            throw err;
        }
    }

    // 2. Live WATI WhatsApp Business Account mode
    const textTarget = channelNumber ? `${channelNumber}:${digits}` : digits;

    if (templateName) {
        const params = buildWatiTemplateParams(templateName, metadata, messageText);
        const res = await sendWatiTemplateMessage(
            digits,
            templateName,
            params,
            `eternelle_${metadata.subOrderNumber || metadata.type || 'alert'}`,
            channelNumber
        );
        return { providerMessageId: res.providerMessageId, mode: `WATI_TEMPLATE(${templateName})` };
    }

    try {
        const textRes = await sendWatiTextMessage(textTarget, messageText);
        return { providerMessageId: textRes.providerMessageId, mode: 'WATI_TEXT' };
    } catch (textErr) {
        // Fallback: if WATI suddenly tells us sandbox target is required (cache stale), retry sandbox target
        if (textErr.watiCode === 8007 || String(textErr.message).includes('SANDBOX_TARGET_REQUIRED')) {
            const refreshed = await getWatiChannelInfo(true);
            const prefix = (refreshed && refreshed.targetPrefix) || 'sandbox';
            const textRes = await sendWatiTextMessage(`${prefix}:${digits}`, messageText);
            return { providerMessageId: textRes.providerMessageId, mode: 'WATI_SANDBOX' };
        }

        // Otherwise fallback to approved WATI template (works outside 24-hour window on live WABA!)
        const tpl =
            metadata.type === 'TEST_ALERT'
                ? 'welcome_wati_v3'
                : fallbackTemplateName || 'shopify_default_order_complete_v5';

        console.warn(
            `[WhatsApp][WATI] Session text failed (${textErr.message}); falling back to approved template "${tpl}"...`
        );

        const params = buildWatiTemplateParams(tpl, metadata, messageText);
        const tplRes = await sendWatiTemplateMessage(
            digits,
            tpl,
            params,
            `eternelle_${metadata.subOrderNumber || metadata.type || 'alert'}`,
            channelNumber
        );
        return { providerMessageId: tplRes.providerMessageId, mode: `WATI_TEMPLATE(${tpl})` };
    }
}

async function dispatchViaMeta(digits, messageText) {
    const { accessToken, phoneNumberId, apiVersion } = config.whatsapp.meta;
    const url = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: digits,
            type: 'text',
            text: { preview_url: false, body: messageText }
        })
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(data?.error?.message || `Meta Cloud API HTTP ${response.status}`);
    }
    return { providerMessageId: data?.messages?.[0]?.id || '' };
}

async function dispatchViaTwilio(e164, messageText) {
    const { accountSid, authToken, from } = config.whatsapp.twilio;
    const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
    const fromAddr = from.startsWith('whatsapp:') ? from : `whatsapp:${from}`;
    const toAddr = `whatsapp:${e164}`;
    const authHeader = 'Basic ' + Buffer.from(`${accountSid}:${authToken}`).toString('base64');

    const body = new URLSearchParams({
        From: fromAddr,
        To: toAddr,
        Body: messageText
    });

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            Authorization: authHeader,
            'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: body.toString()
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(data?.message || `Twilio API HTTP ${response.status}`);
    }
    return { providerMessageId: data?.sid || '' };
}

async function dispatchViaUltraMsg(e164, messageText) {
    const { instanceId, token } = config.whatsapp.ultramsg;
    const url = `https://api.ultramsg.com/${instanceId}/messages/chat`;

    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            token,
            to: e164,
            body: messageText,
            priority: 10
        })
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok || data?.error) {
        throw new Error(data?.error || `UltraMsg HTTP ${response.status}`);
    }
    return { providerMessageId: String(data?.id || '') };
}

async function dispatchViaWebhook(e164, digits, messageText, metadata = {}) {
    const { url, secret } = config.whatsapp.webhook;
    const headers = { 'Content-Type': 'application/json' };
    if (secret) headers['X-Webhook-Secret'] = secret;

    const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
            channel: 'whatsapp',
            to: e164,
            digits,
            message: messageText,
            metadata
        })
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(data?.error || `Webhook HTTP ${response.status}`);
    }
    return { providerMessageId: String(data?.id || data?.messageId || '') };
}

async function sendWhatsAppMessage({ recipientNumber, messageText, metadata = {} }) {
    const normalized = normalizeWhatsAppNumber(recipientNumber);
    if (!normalized.valid) {
        return {
            status: 'FAILED',
            provider: detectActiveProvider(),
            recipientNumber: recipientNumber || '',
            messageText,
            waLink: '',
            providerMessageId: '',
            sentAt: null,
            error: normalized.message
        };
    }

    const provider = detectActiveProvider();
    const waLink = buildWaMeLink(normalized.digits, messageText);

    if (provider === 'WHATSAPP_LINK') {
        console.log(`[WhatsApp][READY_LINK] -> ${normalized.e164} (${metadata.subOrderNumber || 'Alert'})`);
        return {
            status: 'READY_LINK',
            provider,
            recipientNumber: normalized.e164,
            messageText,
            waLink,
            providerMessageId: '',
            sentAt: new Date(),
            error: ''
        };
    }

    try {
        let result;
        if (provider === 'WATI') {
            result = await dispatchViaWati(normalized.digits, messageText, metadata);
        } else if (provider === 'META_CLOUD_API') {
            result = await dispatchViaMeta(normalized.digits, messageText);
        } else if (provider === 'TWILIO') {
            result = await dispatchViaTwilio(normalized.e164, messageText);
        } else if (provider === 'ULTRAMSG') {
            result = await dispatchViaUltraMsg(normalized.e164, messageText);
        } else {
            result = await dispatchViaWebhook(normalized.e164, normalized.digits, messageText, metadata);
        }

        const providerLabel = result.mode || provider;
        console.log(
            `[WhatsApp][SENT via ${providerLabel}] -> ${normalized.e164} (msgId: ${result.providerMessageId})`
        );
        return {
            status: 'SENT',
            provider: providerLabel,
            recipientNumber: normalized.e164,
            messageText,
            waLink,
            providerMessageId: result.providerMessageId,
            sentAt: new Date(),
            error: ''
        };
    } catch (err) {
        console.error(`[WhatsApp][FAILED via ${provider}] -> ${normalized.e164}:`, err.message);
        return {
            status: 'FAILED',
            provider,
            recipientNumber: normalized.e164,
            messageText,
            waLink,
            providerMessageId: '',
            sentAt: null,
            error: err.message
        };
    }
}

async function notifySellerOfNewOrder({ shopOrder, sellerWhatsAppNumber, sellerName = '' }) {
    const messageText = buildOrderWhatsAppMessage(shopOrder);
    const itemsSummary = (shopOrder.items || [])
        .map((i) => `${i.title} x${i.qty} ($${(i.price * i.qty).toLocaleString()})`)
        .join(', ');

    const dispatch = await sendWhatsAppMessage({
        recipientNumber: sellerWhatsAppNumber,
        messageText,
        metadata: {
            type: 'NEW_ORDER',
            orderId: shopOrder.orderId.toString(),
            shopOrderId: shopOrder._id.toString(),
            orderNumber: shopOrder.orderNumber,
            subOrderNumber: shopOrder.subOrderNumber,
            shopName: shopOrder.shopName,
            sellerName: sellerName || shopOrder.shopName,
            buyerName: shopOrder.buyerName,
            buyerPhone: shopOrder.buyerPhone,
            buyerEmail: shopOrder.buyerEmail,
            shippingAddress: shopOrder.shippingAddress,
            itemsSummary,
            grossAmount: shopOrder.grossAmount,
            netPayout: shopOrder.netPayout
        }
    });

    await Notification.create({
        recipientId: shopOrder.sellerId,
        shopId: shopOrder.shopId,
        orderId: shopOrder.orderId,
        shopOrderId: shopOrder._id,
        channel: 'WHATSAPP',
        type: 'NEW_ORDER',
        title: `New Order ${shopOrder.subOrderNumber} — $${shopOrder.grossAmount.toLocaleString()}`,
        message: messageText,
        recipientNumber: dispatch.recipientNumber,
        deliveryStatus: dispatch.status,
        provider: dispatch.provider,
        providerMessageId: dispatch.providerMessageId,
        waLink: dispatch.waLink,
        error: dispatch.error
    });

    return dispatch;
}

function buildBuyerOrderConfirmationMessage(order, shopOrders = []) {
    const dateStr = new Date(order.createdAt || Date.now()).toLocaleString('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short'
    });

    const paymentLabels = {
        ESCROW_CARD: 'Insured Escrow Card',
        CASH_ON_DELIVERY: 'Cash on Armored Delivery',
        BANK_WIRE: 'Sovereign Bank Wire'
    };

    const itemLines = [];
    let idx = 1;
    for (const so of shopOrders) {
        for (const item of so.items || []) {
            const spec = [item.metal, item.carat].filter(Boolean).join(' • ');
            itemLines.push(
                `${idx++}. ${item.title}${spec ? ` (${spec})` : ''} × ${item.qty} — $${(item.price * item.qty).toLocaleString()} [${so.shopName}]`
            );
        }
    }

    const shopNames = [...new Set(shopOrders.map((s) => s.shopName).filter(Boolean))].join(', ');

    return [
        `✨ *ÉTERNELLE GEMS — ORDER CONFIRMED* ✨`,
        ``,
        `Dear *${order.buyerName}*, thank you for your order!`,
        ``,
        `🧾 *Order Number:* ${order.orderNumber}`,
        `📅 *Date:* ${dateStr}`,
        shopNames ? `🏪 *Boutique(s):* ${shopNames}` : null,
        `💳 *Payment:* ${paymentLabels[order.paymentMethod] || order.paymentMethod}`,
        `📍 *Delivery Address:* ${order.shippingAddress}`,
        order.notes ? `📝 *Your Note:* ${order.notes}` : null,
        ``,
        `💎 *Your Ordered Pieces*`,
        ...itemLines,
        ``,
        `🚚 *Insured Delivery:* Complimentary`,
        `💰 *Total Amount:* *$${Number(order.total || 0).toLocaleString()}*`,
        ``,
        `Your order is now being prepared by the atelier. You can track live status updates anytime in your Éternelle Buyer Portal.`
    ]
        .filter((line) => line !== null)
        .join('\n');
}

async function notifyBuyerOfOrderConfirmation({ order, shopOrders = [], buyerWhatsAppNumber }) {
    const messageText = buildBuyerOrderConfirmationMessage(order, shopOrders);
    const itemsSummary = shopOrders
        .flatMap((so) =>
            (so.items || []).map((i) => `${i.title} x${i.qty} ($${(i.price * i.qty).toLocaleString()})`)
        )
        .join(', ');
    const shopNames = [...new Set(shopOrders.map((s) => s.shopName).filter(Boolean))].join(', ');

    const dispatch = await sendWhatsAppMessage({
        recipientNumber: buyerWhatsAppNumber,
        messageText,
        metadata: {
            type: 'ORDER_CONFIRMATION',
            orderId: order._id.toString(),
            orderNumber: order.orderNumber,
            shopName: shopNames || 'Éternelle Gems',
            sellerName: order.buyerName,
            buyerName: order.buyerName,
            buyerPhone: order.buyerPhone,
            buyerEmail: order.buyerEmail,
            shippingAddress: order.shippingAddress,
            itemsSummary,
            grossAmount: order.total,
            netPayout: order.total
        }
    });

    await Notification.create({
        recipientId: order.buyerId,
        orderId: order._id,
        channel: 'WHATSAPP',
        type: 'ORDER_CONFIRMATION',
        title: `Order Confirmed ${order.orderNumber} — $${Number(order.total || 0).toLocaleString()}`,
        message: messageText,
        recipientNumber: dispatch.recipientNumber,
        deliveryStatus: dispatch.status,
        provider: dispatch.provider,
        providerMessageId: dispatch.providerMessageId,
        waLink: dispatch.waLink,
        error: dispatch.error
    });

    return dispatch;
}

// Warm WATI channel cache on boot if WATI is configured
if (detectActiveProvider() === 'WATI') {
    getWatiChannelInfo(true).catch(() => {});
}

module.exports = {
    getWatiChannelInfo,
    getWhatsAppConfigStatus,
    buildOrderWhatsAppMessage,
    buildBuyerOrderConfirmationMessage,
    sendWhatsAppMessage,
    notifySellerOfNewOrder,
    notifyBuyerOfOrderConfirmation
};
