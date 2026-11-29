const config = require('../config/env');
const { Notification } = require('../models/Notification');
const { normalizeWhatsAppNumber } = require('../middleware/validate');

function detectActiveProvider() {
    const requested = config.whatsapp.provider;
    const hasMeta = Boolean(config.whatsapp.meta.accessToken && config.whatsapp.meta.phoneNumberId);
    const hasTwilio = Boolean(
        config.whatsapp.twilio.accountSid &&
        config.whatsapp.twilio.authToken &&
        config.whatsapp.twilio.from
    );
    const hasUltraMsg = Boolean(config.whatsapp.ultramsg.instanceId && config.whatsapp.ultramsg.token);
    const hasWebhook = Boolean(config.whatsapp.webhook.url);

    if (requested === 'meta' && hasMeta) return 'META_CLOUD_API';
    if (requested === 'twilio' && hasTwilio) return 'TWILIO';
    if (requested === 'ultramsg' && hasUltraMsg) return 'ULTRAMSG';
    if (requested === 'webhook' && hasWebhook) return 'WEBHOOK';
    if (requested === 'link') return 'WHATSAPP_LINK';

    if (hasMeta) return 'META_CLOUD_API';
    if (hasTwilio) return 'TWILIO';
    if (hasUltraMsg) return 'ULTRAMSG';
    if (hasWebhook) return 'WEBHOOK';
    return 'WHATSAPP_LINK';
}

function getWhatsAppConfigStatus() {
    const activeProvider = detectActiveProvider();
    const isAutomated = activeProvider !== 'WHATSAPP_LINK';
    return {
        activeProvider,
        isAutomated,
        description: isAutomated
            ? `Automated background WhatsApp dispatch active via ${activeProvider}.`
            : 'WhatsApp Alert Engine active in Direct Link & Audit Log mode. Add Meta Cloud API, Twilio, UltraMsg, or Webhook credentials in .env for hands-free background WhatsApp delivery.'
    };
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
        if (provider === 'META_CLOUD_API') {
            result = await dispatchViaMeta(normalized.digits, messageText);
        } else if (provider === 'TWILIO') {
            result = await dispatchViaTwilio(normalized.e164, messageText);
        } else if (provider === 'ULTRAMSG') {
            result = await dispatchViaUltraMsg(normalized.e164, messageText);
        } else {
            result = await dispatchViaWebhook(normalized.e164, normalized.digits, messageText, metadata);
        }

        console.log(`[WhatsApp][SENT via ${provider}] -> ${normalized.e164} (msgId: ${result.providerMessageId})`);
        return {
            status: 'SENT',
            provider,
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

async function notifySellerOfNewOrder({ shopOrder, sellerWhatsAppNumber }) {
    const messageText = buildOrderWhatsAppMessage(shopOrder);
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
            grossAmount: shopOrder.grossAmount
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

module.exports = {
    getWhatsAppConfigStatus,
    buildOrderWhatsAppMessage,
    sendWhatsAppMessage,
    notifySellerOfNewOrder
};
