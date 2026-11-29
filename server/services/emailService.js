const nodemailer = require('nodemailer');
const config = require('../config/env');
const { Notification } = require('../models/Notification');

let cachedTransporter = null;
let cachedProvider = '';
let cachedEtherealFrom = '';

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatMoney(amount) {
    return `$${Number(amount || 0).toLocaleString('en-US', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    })}`;
}

function formatPaymentMethod(method) {
    if (method === 'BANK_WIRE') return 'Bank Wire';
    if (method === 'CASH_ON_DELIVERY') return 'Cash on Delivery';
    return 'Card Payment';
}

function toAsciiDisplayName(name) {
    return String(name || 'Eternelle Gems')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/["<>]/g, '')
        .trim() || 'Eternelle Gems';
}

function isSmtpConfigured() {
    return Boolean(config.email.host && config.email.user && config.email.pass);
}

function getEmailConfigStatus() {
    if (isSmtpConfigured()) {
        return {
            provider: 'SMTP',
            isConfigured: true,
            host: config.email.host,
            from: config.email.from || config.email.user,
            description: 'Active SMTP Email Delivery'
        };
    }

    if (!config.isProd) {
        return {
            provider: 'ETHEREAL_DEV',
            isConfigured: true,
            host: 'smtp.ethereal.email',
            from: config.email.from || cachedEtherealFrom || 'no-reply@eternelle.dev',
            description: 'Preview Email Inbox (add SMTP credentials in .env for live inbox delivery)'
        };
    }

    return {
        provider: 'UNCONFIGURED',
        isConfigured: false,
        host: '',
        from: '',
        description: 'Email delivery requires SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS environment variables.'
    };
}

async function getTransporter() {
    if (isSmtpConfigured()) {
        if (cachedTransporter && cachedProvider === 'SMTP') {
            return {
                transporter: cachedTransporter,
                provider: 'SMTP',
                fromAddress: config.email.from || config.email.user
            };
        }

        const isSecure = config.email.secure || config.email.port === 465;
        cachedTransporter = nodemailer.createTransport({
            host: config.email.host,
            port: config.email.port,
            secure: isSecure,
            connectionTimeout: 8000,
            greetingTimeout: 8000,
            socketTimeout: 10000,
            auth: {
                user: config.email.user,
                pass: config.email.pass
            }
        });
        cachedProvider = 'SMTP';

        return {
            transporter: cachedTransporter,
            provider: 'SMTP',
            fromAddress: config.email.from || config.email.user
        };
    }

    if (!config.isProd) {
        if (cachedTransporter && cachedProvider === 'ETHEREAL_DEV') {
            return {
                transporter: cachedTransporter,
                provider: 'ETHEREAL_DEV',
                fromAddress: config.email.from || cachedEtherealFrom
            };
        }

        const testAccount = await nodemailer.createTestAccount();
        cachedTransporter = nodemailer.createTransport({
            host: testAccount.smtp.host,
            port: testAccount.smtp.port,
            secure: testAccount.smtp.secure,
            auth: {
                user: testAccount.user,
                pass: testAccount.pass
            }
        });
        cachedProvider = 'ETHEREAL_DEV';
        cachedEtherealFrom = testAccount.user;

        return {
            transporter: cachedTransporter,
            provider: 'ETHEREAL_DEV',
            fromAddress: config.email.from || cachedEtherealFrom
        };
    }

    throw new Error(
        'Email service is not configured. Please set SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS in your environment variables.'
    );
}

/**
 * Clean, lightweight, light-mode transactional receipt layout.
 * High text-to-HTML ratio and clean styling significantly improve Gmail Primary Inbox placement
 * compared to heavy dark-background marketing HTML templates.
 */
function renderEmailShell({ title, subtitle, bodyHtml, footerNote }) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f6f4ef;color:#1f2937;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f6f4ef;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e5dfd3;border-radius:10px;">
          <tr>
            <td style="padding:24px 28px 18px;border-bottom:2px solid #c59f5d;">
              <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#8e6933;font-weight:700;margin-bottom:6px;">
                Eternelle Gems
              </div>
              <h1 style="margin:0;font-size:21px;line-height:1.3;color:#111827;font-weight:600;">
                ${escapeHtml(title)}
              </h1>
              ${subtitle ? `<p style="margin:6px 0 0;font-size:13px;line-height:1.5;color:#6b7280;">${escapeHtml(subtitle)}</p>` : ''}
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px;font-size:14px;line-height:1.6;color:#1f2937;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px 20px;border-top:1px solid #ece8df;background-color:#faf9f6;font-size:12px;line-height:1.55;color:#6b7280;">
              ${footerNote || 'Eternelle Gems — Fine Jewelry & Gemstone Marketplace. Reply to this email if you need assistance.'}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function sendMail({ to, subject, html, text, replyTo }) {
    const recipientEmail = String(to || '').trim().toLowerCase();
    if (!recipientEmail) {
        return {
            status: 'FAILED',
            provider: isSmtpConfigured() ? 'SMTP' : (config.isProd ? 'UNCONFIGURED' : 'ETHEREAL_DEV'),
            recipientEmail: '',
            subject: subject || '',
            messageId: '',
            previewUrl: '',
            sentAt: null,
            error: 'Recipient email address is missing.'
        };
    }

    try {
        const { transporter, provider, fromAddress } = await getTransporter();
        const safeFromName = toAsciiDisplayName(config.email.fromName);

        const mailOptions = {
            from: {
                name: safeFromName,
                address: fromAddress
            },
            replyTo: replyTo || fromAddress,
            to: recipientEmail,
            subject,
            text,
            html,
            headers: {
                'X-Auto-Response-Suppress': 'OOF, AutoReply'
            }
        };

        const info = await transporter.sendMail(mailOptions);

        const previewUrl =
            provider === 'ETHEREAL_DEV' ? nodemailer.getTestMessageUrl(info) || '' : '';

        return {
            status: 'SENT',
            provider,
            recipientEmail,
            subject,
            messageId: info.messageId || '',
            previewUrl,
            sentAt: new Date(),
            error: ''
        };
    } catch (err) {
        return {
            status: 'FAILED',
            provider: isSmtpConfigured() ? 'SMTP' : (config.isProd ? 'UNCONFIGURED' : 'ETHEREAL_DEV'),
            recipientEmail,
            subject,
            messageId: '',
            previewUrl: '',
            sentAt: null,
            error: err.message || 'Unable to send email at this time.'
        };
    }
}

async function sendVerificationCodeEmail({ name, email, role, code, expiresInMinutes = 10 }) {
    const roleLabel = role === 'SELLER' ? 'Seller account' : 'Buyer account';
    const subject = `Your Eternelle Gems verification code is ${code}`;

    const text = [
        `Hello ${name},`,
        ``,
        `Use the 6-digit verification code below to confirm your email and finish creating your ${roleLabel} on Eternelle Gems:`,
        ``,
        `Verification Code: ${code}`,
        ``,
        `This code expires in ${expiresInMinutes} minutes.`,
        `Your account is created only after you enter this code. Once verified, you can sign in with your email and password.`,
        ``,
        `If you did not request this code, you can safely ignore this message.`
    ].join('\n');

    const bodyHtml = `
      <p style="margin:0 0 14px;">Hello <strong>${escapeHtml(name)}</strong>,</p>
      <p style="margin:0 0 18px;">Use the verification code below to confirm your email address and finish creating your <strong>${escapeHtml(roleLabel)}</strong> on Eternelle Gems.</p>
      <div style="margin:20px 0;padding:18px;text-align:center;background-color:#faf8f3;border:1px solid #d6c39b;border-radius:8px;">
        <div style="font-size:11px;letter-spacing:1.8px;text-transform:uppercase;color:#8e6933;margin-bottom:8px;">Verification Code</div>
        <div style="font-size:32px;font-weight:700;letter-spacing:8px;color:#111827;font-family:'Courier New',Courier,monospace;">${escapeHtml(code)}</div>
      </div>
      <p style="margin:0 0 10px;color:#374151;">This code expires in <strong>${expiresInMinutes} minutes</strong>.</p>
      <p style="margin:0;color:#6b7280;font-size:13px;">Your account is only created after you enter this code. Once verified, you can sign in anytime.</p>
    `;

    const html = renderEmailShell({
        title: 'Verify your email address',
        subtitle: `Account verification for ${roleLabel}`,
        bodyHtml,
        footerNote: 'If you did not request an Eternelle Gems account, no action is needed.'
    });

    return sendMail({ to: email, subject, html, text });
}

function buildItemsTableHtml(items, includeShopName = false) {
    const rows = items
        .map((item) => {
            const metaParts = [item.metal, item.carat].filter(Boolean).join(' - ');
            const lineTotal = Number(item.price || 0) * Number(item.qty || 1);
            return `
              <tr>
                <td style="padding:10px 8px;border-bottom:1px solid #ece8df;color:#111827;">
                  <div style="font-weight:600;">${escapeHtml(item.title)}</div>
                  ${includeShopName && item.shopName ? `<div style="font-size:12px;color:#8e6933;margin-top:2px;">Shop: ${escapeHtml(item.shopName)}</div>` : ''}
                  ${metaParts ? `<div style="font-size:12px;color:#6b7280;margin-top:2px;">${escapeHtml(metaParts)}</div>` : ''}
                </td>
                <td align="center" style="padding:10px 8px;border-bottom:1px solid #ece8df;color:#374151;">${Number(item.qty || 1)}</td>
                <td align="right" style="padding:10px 8px;border-bottom:1px solid #ece8df;color:#111827;font-weight:600;">${formatMoney(lineTotal)}</td>
              </tr>
            `;
        })
        .join('');

    return `
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;margin:14px 0;border:1px solid #ece8df;border-radius:6px;">
        <thead>
          <tr style="background-color:#faf8f3;">
            <th align="left" style="padding:9px 8px;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#6b7280;border-bottom:1px solid #e5dfd3;">Item</th>
            <th align="center" style="padding:9px 8px;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#6b7280;border-bottom:1px solid #e5dfd3;">Qty</th>
            <th align="right" style="padding:9px 8px;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#6b7280;border-bottom:1px solid #e5dfd3;">Subtotal</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
}

async function sendBuyerOrderConfirmationEmail({ order, shopOrders = [] }) {
    const boutiqueNames = [...new Set(shopOrders.map((so) => so.shopName).filter(Boolean))];
    const allItems = shopOrders.flatMap((so) =>
        (so.items || []).map((item) => ({
            title: item.title,
            qty: item.qty,
            price: item.price,
            metal: item.metal,
            carat: item.carat,
            shopName: so.shopName
        }))
    );

    const paymentLabel = formatPaymentMethod(order.paymentMethod);
    const placedDate = new Date(order.createdAt || Date.now()).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });

    const subject = `Your Eternelle Gems order ${order.orderNumber} is confirmed`;

    const textItems = allItems
        .map(
            (i) =>
                `- ${i.qty}x ${i.title}${i.shopName ? ` (${i.shopName})` : ''} - ${formatMoney(Number(i.price) * Number(i.qty))}`
        )
        .join('\n');

    const text = [
        `Hello ${order.buyerName},`,
        ``,
        `Thank you for your order with Eternelle Gems. We have received your order and notified ${boutiqueNames.length > 1 ? 'the shops' : 'the shop'} to begin preparing your items.`,
        ``,
        `Order Number: ${order.orderNumber}`,
        `Date: ${placedDate}`,
        boutiqueNames.length ? `Shop: ${boutiqueNames.join(', ')}` : '',
        `Payment: ${paymentLabel}`,
        `Status: ${order.status || 'Processing'}`,
        ``,
        `Ordered Items:`,
        textItems,
        ``,
        `Shipping: Included ($0)`,
        `Total: ${formatMoney(order.total)}`,
        ``,
        `Delivery Address:`,
        `${order.buyerName}`,
        `${order.shippingAddress}`,
        `Phone: ${order.buyerPhone}`,
        order.notes ? `Notes: ${order.notes}` : '',
        ``,
        `You can check order updates anytime under My Orders in your Eternelle Gems account.`
    ]
        .filter(Boolean)
        .join('\n');

    const bodyHtml = `
      <p style="margin:0 0 12px;">Hello <strong>${escapeHtml(order.buyerName)}</strong>,</p>
      <p style="margin:0 0 18px;">Thank you for your order with Eternelle Gems. Your order has been received and shared with ${boutiqueNames.length > 1 ? 'the partner shops' : 'the shop'} for preparation.</p>

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#faf9f6;border:1px solid #e5dfd3;border-radius:8px;margin-bottom:18px;">
        <tr>
          <td style="padding:10px 14px;color:#6b7280;font-size:13px;border-bottom:1px solid #ece8df;">Order Number</td>
          <td align="right" style="padding:10px 14px;color:#111827;font-weight:700;font-size:13px;border-bottom:1px solid #ece8df;">${escapeHtml(order.orderNumber)}</td>
        </tr>
        <tr>
          <td style="padding:9px 14px;color:#6b7280;font-size:13px;border-bottom:1px solid #ece8df;">Date</td>
          <td align="right" style="padding:9px 14px;color:#111827;font-size:13px;border-bottom:1px solid #ece8df;">${escapeHtml(placedDate)}</td>
        </tr>
        ${boutiqueNames.length ? `<tr><td style="padding:9px 14px;color:#6b7280;font-size:13px;border-bottom:1px solid #ece8df;">Shop</td><td align="right" style="padding:9px 14px;color:#111827;font-size:13px;border-bottom:1px solid #ece8df;">${escapeHtml(boutiqueNames.join(', '))}</td></tr>` : ''}
        <tr>
          <td style="padding:9px 14px;color:#6b7280;font-size:13px;border-bottom:1px solid #ece8df;">Payment</td>
          <td align="right" style="padding:9px 14px;color:#111827;font-size:13px;border-bottom:1px solid #ece8df;">${escapeHtml(paymentLabel)}</td>
        </tr>
        <tr>
          <td style="padding:9px 14px;color:#6b7280;font-size:13px;">Status</td>
          <td align="right" style="padding:9px 14px;color:#15803d;font-weight:600;font-size:13px;">${escapeHtml(order.status || 'Processing')}</td>
        </tr>
      </table>

      <div style="font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#8e6933;font-weight:700;margin-bottom:4px;">Order Summary</div>
      ${buildItemsTableHtml(allItems, boutiqueNames.length > 1)}

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:10px 0 20px;">
        <tr>
          <td style="padding:4px 0;color:#6b7280;">Insured Shipping</td>
          <td align="right" style="padding:4px 0;color:#15803d;font-weight:600;">Included ($0)</td>
        </tr>
        <tr>
          <td style="padding:10px 0 0;border-top:1px solid #e5dfd3;font-size:15px;font-weight:700;color:#111827;">Total</td>
          <td align="right" style="padding:10px 0 0;border-top:1px solid #e5dfd3;font-size:17px;font-weight:700;color:#8e6933;">${formatMoney(order.total)}</td>
        </tr>
      </table>

      <div style="padding:14px 16px;background-color:#faf9f6;border:1px solid #e5dfd3;border-radius:8px;">
        <div style="font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#8e6933;font-weight:700;margin-bottom:6px;">Delivery Address</div>
        <div style="color:#111827;font-weight:600;">${escapeHtml(order.buyerName)}</div>
        <div style="color:#374151;margin-top:3px;">${escapeHtml(order.shippingAddress)}</div>
        <div style="color:#374151;margin-top:3px;">Phone: ${escapeHtml(order.buyerPhone)}</div>
        ${order.notes ? `<div style="color:#6b7280;margin-top:6px;">Notes: ${escapeHtml(order.notes)}</div>` : ''}
      </div>
    `;

    const html = renderEmailShell({
        title: `Order Confirmed (${order.orderNumber})`,
        subtitle: `Receipt for ${order.buyerName}`,
        bodyHtml,
        footerNote: 'You can track shipment updates anytime under My Orders in your Eternelle Gems account. Reply directly if you have any questions about your order.'
    });

    const dispatch = await sendMail({
        to: order.buyerEmail,
        subject,
        html,
        text
    });

    const notification = await Notification.create({
        recipientId: order.buyerId,
        orderId: order._id,
        channel: 'EMAIL',
        type: 'ORDER_CONFIRMATION',
        title: `Order Confirmed - ${order.orderNumber}`,
        message: text,
        recipientEmail: dispatch.recipientEmail,
        deliveryStatus: dispatch.status,
        provider: dispatch.provider,
        messageId: dispatch.messageId,
        previewUrl: dispatch.previewUrl,
        error: dispatch.error
    });

    return { dispatch, notification };
}

async function sendSellerNewOrderEmail({ shopOrder, sellerEmail, sellerName }) {
    const rawRate =
        shopOrder.commissionRate !== undefined && shopOrder.commissionRate !== null
            ? Number(shopOrder.commissionRate)
            : 8;
    const normalizedRate = rawRate > 0 && rawRate < 1 ? rawRate * 100 : rawRate;
    const commissionPct = Number(normalizedRate.toFixed(2));
    const subject = `New order ${shopOrder.subOrderNumber} for ${shopOrder.shopName}`;

    const textItems = (shopOrder.items || [])
        .map((i) => `- ${i.qty}x ${i.title} - ${formatMoney(Number(i.price) * Number(i.qty))}`)
        .join('\n');

    const text = [
        `Hello ${sellerName || shopOrder.shopName},`,
        ``,
        `You have received a new order for ${shopOrder.shopName}. Please review the items and customer delivery details below:`,
        ``,
        `Sub-Order Number: ${shopOrder.subOrderNumber}`,
        `Master Order: ${shopOrder.orderNumber}`,
        `Status: ${shopOrder.status || 'Processing'}`,
        ``,
        `Customer & Delivery Details:`,
        `Buyer Name: ${shopOrder.buyerName}`,
        `Buyer Email: ${shopOrder.buyerEmail}`,
        `Buyer Phone: ${shopOrder.buyerPhone}`,
        `Delivery Address: ${shopOrder.shippingAddress}`,
        shopOrder.notes ? `Customer Notes: ${shopOrder.notes}` : '',
        ``,
        `Ordered Items:`,
        textItems,
        ``,
        `Gross Order Value: ${formatMoney(shopOrder.grossAmount)}`,
        `Platform Fee (${commissionPct}%): -${formatMoney(shopOrder.commissionFee)}`,
        `Your Net Payout: ${formatMoney(shopOrder.netPayout)}`,
        ``,
        `Sign in to your Seller Portal on Eternelle Gems to confirm and update order fulfillment status.`
    ]
        .filter(Boolean)
        .join('\n');

    const bodyHtml = `
      <p style="margin:0 0 12px;">Hello <strong>${escapeHtml(sellerName || shopOrder.shopName)}</strong>,</p>
      <p style="margin:0 0 18px;">A new order has been placed with <strong>${escapeHtml(shopOrder.shopName)}</strong>. Please review the items and customer delivery information below.</p>

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#faf9f6;border:1px solid #e5dfd3;border-radius:8px;margin-bottom:18px;">
        <tr>
          <td style="padding:10px 14px;color:#6b7280;font-size:13px;border-bottom:1px solid #ece8df;">Sub-Order #</td>
          <td align="right" style="padding:10px 14px;color:#111827;font-weight:700;font-size:13px;border-bottom:1px solid #ece8df;">${escapeHtml(shopOrder.subOrderNumber)}</td>
        </tr>
        <tr>
          <td style="padding:9px 14px;color:#6b7280;font-size:13px;border-bottom:1px solid #ece8df;">Master Order #</td>
          <td align="right" style="padding:9px 14px;color:#111827;font-size:13px;border-bottom:1px solid #ece8df;">${escapeHtml(shopOrder.orderNumber)}</td>
        </tr>
        <tr>
          <td style="padding:9px 14px;color:#6b7280;font-size:13px;border-bottom:1px solid #ece8df;">Shop</td>
          <td align="right" style="padding:9px 14px;color:#111827;font-size:13px;border-bottom:1px solid #ece8df;">${escapeHtml(shopOrder.shopName)}</td>
        </tr>
        <tr>
          <td style="padding:9px 14px;color:#6b7280;font-size:13px;">Status</td>
          <td align="right" style="padding:9px 14px;color:#b45309;font-weight:600;font-size:13px;">${escapeHtml(shopOrder.status || 'Processing')}</td>
        </tr>
      </table>

      <div style="padding:14px 16px;background-color:#faf9f6;border:1px solid #e5dfd3;border-radius:8px;margin-bottom:18px;">
        <div style="font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#8e6933;font-weight:700;margin-bottom:6px;">Buyer &amp; Shipping Details</div>
        <div style="color:#111827;font-weight:600;">${escapeHtml(shopOrder.buyerName)}</div>
        <div style="color:#374151;margin-top:3px;">Email: ${escapeHtml(shopOrder.buyerEmail)}</div>
        <div style="color:#374151;margin-top:3px;">Phone: ${escapeHtml(shopOrder.buyerPhone)}</div>
        <div style="color:#374151;margin-top:3px;">Address: ${escapeHtml(shopOrder.shippingAddress)}</div>
        ${shopOrder.notes ? `<div style="color:#8e6933;margin-top:6px;">Customer Notes: ${escapeHtml(shopOrder.notes)}</div>` : ''}
      </div>

      <div style="font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#8e6933;font-weight:700;margin-bottom:4px;">Ordered Items</div>
      ${buildItemsTableHtml(shopOrder.items || [], false)}

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:10px 0 8px;">
        <tr>
          <td style="padding:4px 0;color:#6b7280;">Gross Order Total</td>
          <td align="right" style="padding:4px 0;color:#111827;">${formatMoney(shopOrder.grossAmount)}</td>
        </tr>
        <tr>
          <td style="padding:4px 0;color:#6b7280;">Platform Fee (${commissionPct}%)</td>
          <td align="right" style="padding:4px 0;color:#b91c1c;">-${formatMoney(shopOrder.commissionFee)}</td>
        </tr>
        <tr>
          <td style="padding:10px 0 0;border-top:1px solid #e5dfd3;font-size:15px;font-weight:700;color:#111827;">Your Net Payout</td>
          <td align="right" style="padding:10px 0 0;border-top:1px solid #e5dfd3;font-size:17px;font-weight:700;color:#15803d;">${formatMoney(shopOrder.netPayout)}</td>
        </tr>
      </table>
    `;

    const html = renderEmailShell({
        title: `New Order for ${shopOrder.shopName}`,
        subtitle: `Sub-Order ${shopOrder.subOrderNumber}`,
        bodyHtml,
        footerNote: 'Sign in to your Seller Portal on Eternelle Gems to update fulfillment status (Confirmed, Shipped, or Delivered).'
    });

    const dispatch = await sendMail({
        to: sellerEmail,
        subject,
        html,
        text,
        replyTo: shopOrder.buyerEmail || undefined
    });

    const notification = await Notification.create({
        recipientId: shopOrder.sellerId,
        shopId: shopOrder.shopId,
        orderId: shopOrder.orderId,
        shopOrderId: shopOrder._id,
        channel: 'EMAIL',
        type: 'NEW_ORDER',
        title: `New Order ${shopOrder.subOrderNumber} - ${shopOrder.shopName}`,
        message: text,
        recipientEmail: dispatch.recipientEmail,
        deliveryStatus: dispatch.status,
        provider: dispatch.provider,
        messageId: dispatch.messageId,
        previewUrl: dispatch.previewUrl,
        error: dispatch.error
    });

    return { dispatch, notification };
}

async function sendTestEmail({ to, recipientName, shopName, recipientId, shopId = null }) {
    const label = shopName || 'Eternelle Gems';
    const subject = `Email order alerts verified for ${label}`;
    const text = [
        `Hello ${recipientName || label},`,
        ``,
        `This test email confirms that your inbox (${to}) is active and ready to receive instant order notifications for ${label}.`
    ].join('\n');

    const bodyHtml = `
      <p style="margin:0 0 12px;">Hello <strong>${escapeHtml(recipientName || label)}</strong>,</p>
      <p style="margin:0 0 16px;">This test email confirms that your inbox (<strong>${escapeHtml(to)}</strong>) is configured to receive instant order notifications for <strong>${escapeHtml(label)}</strong>.</p>
      <div style="padding:12px 14px;background-color:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;color:#166534;font-weight:600;">
        Email notifications are active and working properly.
      </div>
    `;

    const html = renderEmailShell({
        title: 'Email Notifications Active',
        subtitle: label,
        bodyHtml
    });

    const dispatch = await sendMail({ to, subject, html, text });

    const notification = await Notification.create({
        recipientId,
        shopId,
        channel: 'EMAIL',
        type: 'TEST_EMAIL',
        title: `Test Email - ${label}`,
        message: text,
        recipientEmail: dispatch.recipientEmail,
        deliveryStatus: dispatch.status,
        provider: dispatch.provider,
        messageId: dispatch.messageId,
        previewUrl: dispatch.previewUrl,
        error: dispatch.error
    });

    return { dispatch, notification };
}

module.exports = {
    isSmtpConfigured,
    getEmailConfigStatus,
    sendMail,
    sendVerificationCodeEmail,
    sendBuyerOrderConfirmationEmail,
    sendSellerNewOrderEmail,
    sendTestEmail
};
