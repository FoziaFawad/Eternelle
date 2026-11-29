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
    if (method === 'BANK_WIRE') return 'Private Bank Wire';
    if (method === 'CASH_ON_DELIVERY') return 'Cash on Delivery';
    return 'Card Payment (Buyer Protected)';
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

function renderEmailShell({ eyebrow, title, subtitle, bodyHtml, footerNote }) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#0b0b0e;color:#f5f0e6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b0b0e;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background-color:#141419;border:1px solid rgba(212,175,55,0.28);border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:26px 28px 20px;border-bottom:1px solid rgba(212,175,55,0.18);background:linear-gradient(135deg,#18151d 0%,#121217 100%);">
              <div style="font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#d4af37;font-weight:700;margin-bottom:8px;">
                ${escapeHtml(eyebrow || 'ÉTERNELLE GEMS')}
              </div>
              <h1 style="margin:0;font-size:24px;line-height:1.25;color:#ffffff;font-weight:600;">
                ${escapeHtml(title)}
              </h1>
              ${subtitle ? `<p style="margin:8px 0 0;font-size:14px;line-height:1.5;color:#bfb8aa;">${escapeHtml(subtitle)}</p>` : ''}
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px;font-size:14px;line-height:1.65;color:#e8e2d7;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px 24px;border-top:1px solid rgba(255,255,255,0.08);background-color:#101014;font-size:12px;line-height:1.6;color:#938c7e;">
              ${footerNote || 'Thank you for choosing Éternelle Gems — Fine Jewelry &amp; Gemstone Marketplace.'}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function sendMail({ to, subject, html, text }) {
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
        const fromName = (config.email.fromName || 'Éternelle Gems').replace(/"/g, '');
        const info = await transporter.sendMail({
            from: `"${fromName}" <${fromAddress}>`,
            to: recipientEmail,
            subject,
            text,
            html
        });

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
    const roleLabel = role === 'SELLER' ? 'Seller / Boutique Account' : 'Buyer Account';
    const subject = `Your Éternelle Gems Verification Code: ${code}`;

    const text = [
        `ÉTERNELLE GEMS — EMAIL VERIFICATION`,
        ``,
        `Hello ${name},`,
        `Please enter the 6-digit verification code below to verify your email and finish creating your ${roleLabel}:`,
        ``,
        `VERIFICATION CODE: ${code}`,
        ``,
        `This code expires in ${expiresInMinutes} minutes.`,
        `Your account will only be created once you enter this verification code.`,
        ``,
        `If you did not request this code, you can safely ignore this email.`
    ].join('\n');

    const bodyHtml = `
      <p style="margin:0 0 16px;">Hello <strong>${escapeHtml(name)}</strong>,</p>
      <p style="margin:0 0 20px;">Use the verification code below to confirm your email address and complete creating your <strong>${escapeHtml(roleLabel)}</strong> on Éternelle Gems.</p>
      <div style="margin:22px 0;padding:22px 18px;text-align:center;background-color:#1c1a15;border:1px solid rgba(212,175,55,0.45);border-radius:12px;">
        <div style="font-size:11px;letter-spacing:2.4px;text-transform:uppercase;color:#d4af37;margin-bottom:10px;">6-Digit Verification Code</div>
        <div style="font-size:36px;font-weight:700;letter-spacing:10px;color:#ffffff;font-family:'Courier New',Courier,monospace;">${escapeHtml(code)}</div>
      </div>
      <p style="margin:0 0 12px;color:#bfb8aa;">This code will expire in <strong style="color:#ffffff;">${expiresInMinutes} minutes</strong>.</p>
      <p style="margin:0;color:#9c9587;font-size:13px;">Your account is only created after you verify this code. Once verified, you can sign in with your email and password.</p>
    `;

    const html = renderEmailShell({
        eyebrow: 'ÉTERNELLE GEMS • ACCOUNT VERIFICATION',
        title: 'Verify Your Email Address',
        subtitle: `Complete registration for your ${roleLabel}`,
        bodyHtml,
        footerNote: 'If you did not request an Éternelle Gems account, no action is required and no account has been created.'
    });

    return sendMail({ to: email, subject, html, text });
}

function buildItemsTableHtml(items, includeShopName = false) {
    const rows = items
        .map((item) => {
            const metaParts = [item.metal, item.carat].filter(Boolean).join(' • ');
            const lineTotal = Number(item.price || 0) * Number(item.qty || 1);
            return `
              <tr>
                <td style="padding:11px 10px;border-bottom:1px solid rgba(255,255,255,0.08);color:#ffffff;">
                  <div style="font-weight:600;">${escapeHtml(item.title)}</div>
                  ${includeShopName && item.shopName ? `<div style="font-size:12px;color:#d4af37;margin-top:2px;">Boutique: ${escapeHtml(item.shopName)}</div>` : ''}
                  ${metaParts ? `<div style="font-size:12px;color:#9e978a;margin-top:2px;">${escapeHtml(metaParts)}</div>` : ''}
                </td>
                <td align="center" style="padding:11px 10px;border-bottom:1px solid rgba(255,255,255,0.08);color:#d7d0c3;">${Number(item.qty || 1)}</td>
                <td align="right" style="padding:11px 10px;border-bottom:1px solid rgba(255,255,255,0.08);color:#f3ead7;font-weight:600;">${formatMoney(lineTotal)}</td>
              </tr>
            `;
        })
        .join('');

    return `
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;margin:16px 0;background-color:#101015;border:1px solid rgba(255,255,255,0.08);border-radius:10px;">
        <thead>
          <tr style="background-color:rgba(212,175,55,0.1);">
            <th align="left" style="padding:10px;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#d4af37;">Item</th>
            <th align="center" style="padding:10px;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#d4af37;">Qty</th>
            <th align="right" style="padding:10px;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#d4af37;">Amount</th>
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
    const placedDate = new Date(order.createdAt || Date.now()).toLocaleString('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short'
    });

    const subject = `Order Confirmed — ${order.orderNumber} | Éternelle Gems`;

    const textItems = allItems
        .map(
            (i) =>
                `- ${i.qty}x ${i.title}${i.shopName ? ` (${i.shopName})` : ''} — ${formatMoney(Number(i.price) * Number(i.qty))}`
        )
        .join('\n');

    const text = [
        `ÉTERNELLE GEMS — ORDER CONFIRMATION`,
        ``,
        `Hello ${order.buyerName},`,
        `Thank you for your order! Your purchase has been confirmed and sent to the boutique(s) for insured fulfillment.`,
        ``,
        `Order Number: ${order.orderNumber}`,
        `Order Date: ${placedDate}`,
        boutiqueNames.length ? `Boutique(s): ${boutiqueNames.join(', ')}` : '',
        `Payment Method: ${paymentLabel}`,
        `Status: ${order.status || 'Processing'}`,
        ``,
        `Items Ordered:`,
        textItems,
        ``,
        `Insured Delivery: Complimentary`,
        `Order Total: ${formatMoney(order.total)}`,
        ``,
        `Delivery Details:`,
        `Recipient: ${order.buyerName}`,
        `Phone: ${order.buyerPhone}`,
        `Address: ${order.shippingAddress}`,
        order.notes ? `Notes: ${order.notes}` : '',
        ``,
        `You can track your order anytime from My Orders in your Éternelle Gems account.`
    ]
        .filter(Boolean)
        .join('\n');

    const bodyHtml = `
      <p style="margin:0 0 14px;">Hello <strong>${escapeHtml(order.buyerName)}</strong>,</p>
      <p style="margin:0 0 18px;">Thank you for shopping with Éternelle Gems. Your order has been confirmed and shared with ${boutiqueNames.length > 1 ? 'our partner boutiques' : 'the boutique'} for insured preparation.</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#1a191f;border:1px solid rgba(212,175,55,0.25);border-radius:10px;padding:14px 16px;margin-bottom:18px;">
        <tr>
          <td style="padding:4px 0;color:#9e978a;font-size:13px;">Order Number</td>
          <td align="right" style="padding:4px 0;color:#d4af37;font-weight:700;font-size:14px;">${escapeHtml(order.orderNumber)}</td>
        </tr>
        <tr>
          <td style="padding:4px 0;color:#9e978a;font-size:13px;">Order Date</td>
          <td align="right" style="padding:4px 0;color:#ffffff;font-size:13px;">${escapeHtml(placedDate)}</td>
        </tr>
        ${boutiqueNames.length ? `<tr><td style="padding:4px 0;color:#9e978a;font-size:13px;">Boutique(s)</td><td align="right" style="padding:4px 0;color:#ffffff;font-size:13px;">${escapeHtml(boutiqueNames.join(', '))}</td></tr>` : ''}
        <tr>
          <td style="padding:4px 0;color:#9e978a;font-size:13px;">Payment Method</td>
          <td align="right" style="padding:4px 0;color:#ffffff;font-size:13px;">${escapeHtml(paymentLabel)}</td>
        </tr>
        <tr>
          <td style="padding:4px 0;color:#9e978a;font-size:13px;">Status</td>
          <td align="right" style="padding:4px 0;color:#4ade80;font-weight:600;font-size:13px;">${escapeHtml(order.status || 'Processing')}</td>
        </tr>
      </table>

      <div style="font-size:12px;letter-spacing:1.6px;text-transform:uppercase;color:#d4af37;font-weight:700;margin-bottom:6px;">Order Summary</div>
      ${buildItemsTableHtml(allItems, boutiqueNames.length > 1)}

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:12px 0 20px;">
        <tr>
          <td style="padding:4px 0;color:#bfb8aa;">Insured Delivery</td>
          <td align="right" style="padding:4px 0;color:#4ade80;font-weight:600;">Complimentary</td>
        </tr>
        <tr>
          <td style="padding:10px 0 0;border-top:1px solid rgba(255,255,255,0.12);font-size:16px;font-weight:700;color:#ffffff;">Order Total</td>
          <td align="right" style="padding:10px 0 0;border-top:1px solid rgba(255,255,255,0.12);font-size:18px;font-weight:700;color:#d4af37;">${formatMoney(order.total)}</td>
        </tr>
      </table>

      <div style="padding:14px 16px;background-color:#101015;border:1px solid rgba(255,255,255,0.08);border-radius:10px;">
        <div style="font-size:12px;letter-spacing:1.4px;text-transform:uppercase;color:#d4af37;font-weight:700;margin-bottom:8px;">Delivery Details</div>
        <div style="color:#ffffff;font-weight:600;">${escapeHtml(order.buyerName)}</div>
        <div style="color:#bfb8aa;margin-top:3px;">${escapeHtml(order.shippingAddress)}</div>
        <div style="color:#bfb8aa;margin-top:3px;">Phone: ${escapeHtml(order.buyerPhone)}</div>
        ${order.notes ? `<div style="color:#bfb8aa;margin-top:6px;">Notes: ${escapeHtml(order.notes)}</div>` : ''}
      </div>
    `;

    const html = renderEmailShell({
        eyebrow: 'ÉTERNELLE GEMS • ORDER CONFIRMATION',
        title: 'Your Order is Confirmed',
        subtitle: `Reference ${order.orderNumber}`,
        bodyHtml,
        footerNote: 'Track shipment milestones anytime under My Orders in your Éternelle Gems account.'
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
        title: `Order Confirmed — ${order.orderNumber}`,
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
    const commissionPct = rawRate > 0 && rawRate < 1 ? Math.round(rawRate * 100) : Math.round(rawRate);
    const subject = `New Order Received — ${shopOrder.subOrderNumber} (${shopOrder.shopName})`;

    const textItems = (shopOrder.items || [])
        .map((i) => `- ${i.qty}x ${i.title} — ${formatMoney(Number(i.price) * Number(i.qty))}`)
        .join('\n');

    const text = [
        `ÉTERNELLE GEMS — NEW BOUTIQUE ORDER RECEIVED`,
        ``,
        `Hello ${sellerName || shopOrder.shopName},`,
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
        `Ordered Pieces:`,
        textItems,
        ``,
        `Gross Order Value: ${formatMoney(shopOrder.grossAmount)}`,
        `Platform Fee (${commissionPct}%): -${formatMoney(shopOrder.commissionFee)}`,
        `Your Net Payout: ${formatMoney(shopOrder.netPayout)}`,
        ``,
        `Sign in to your Seller Portal on Éternelle Gems to confirm and update order fulfillment status.`
    ]
        .filter(Boolean)
        .join('\n');

    const bodyHtml = `
      <p style="margin:0 0 14px;">Hello <strong>${escapeHtml(sellerName || shopOrder.shopName)}</strong>,</p>
      <p style="margin:0 0 18px;">A new order has been placed with <strong>${escapeHtml(shopOrder.shopName)}</strong>. Please review the pieces and delivery information below to prepare fulfillment.</p>

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#1a191f;border:1px solid rgba(212,175,55,0.28);border-radius:10px;padding:14px 16px;margin-bottom:18px;">
        <tr>
          <td style="padding:4px 0;color:#9e978a;font-size:13px;">Sub-Order #</td>
          <td align="right" style="padding:4px 0;color:#d4af37;font-weight:700;font-size:14px;">${escapeHtml(shopOrder.subOrderNumber)}</td>
        </tr>
        <tr>
          <td style="padding:4px 0;color:#9e978a;font-size:13px;">Master Order #</td>
          <td align="right" style="padding:4px 0;color:#ffffff;font-size:13px;">${escapeHtml(shopOrder.orderNumber)}</td>
        </tr>
        <tr>
          <td style="padding:4px 0;color:#9e978a;font-size:13px;">Boutique</td>
          <td align="right" style="padding:4px 0;color:#ffffff;font-size:13px;">${escapeHtml(shopOrder.shopName)}</td>
        </tr>
        <tr>
          <td style="padding:4px 0;color:#9e978a;font-size:13px;">Status</td>
          <td align="right" style="padding:4px 0;color:#fbbf24;font-weight:600;font-size:13px;">${escapeHtml(shopOrder.status || 'Processing')}</td>
        </tr>
      </table>

      <div style="padding:14px 16px;background-color:#101015;border:1px solid rgba(255,255,255,0.08);border-radius:10px;margin-bottom:18px;">
        <div style="font-size:12px;letter-spacing:1.4px;text-transform:uppercase;color:#d4af37;font-weight:700;margin-bottom:8px;">Buyer &amp; Shipping Details</div>
        <div style="color:#ffffff;font-weight:600;">${escapeHtml(shopOrder.buyerName)}</div>
        <div style="color:#bfb8aa;margin-top:3px;">Email: ${escapeHtml(shopOrder.buyerEmail)}</div>
        <div style="color:#bfb8aa;margin-top:3px;">Phone: ${escapeHtml(shopOrder.buyerPhone)}</div>
        <div style="color:#bfb8aa;margin-top:3px;">Address: ${escapeHtml(shopOrder.shippingAddress)}</div>
        ${shopOrder.notes ? `<div style="color:#f5d57a;margin-top:6px;">Customer Notes: ${escapeHtml(shopOrder.notes)}</div>` : ''}
      </div>

      <div style="font-size:12px;letter-spacing:1.6px;text-transform:uppercase;color:#d4af37;font-weight:700;margin-bottom:6px;">Ordered Items</div>
      ${buildItemsTableHtml(shopOrder.items || [], false)}

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:12px 0 8px;">
        <tr>
          <td style="padding:4px 0;color:#bfb8aa;">Gross Order Total</td>
          <td align="right" style="padding:4px 0;color:#ffffff;">${formatMoney(shopOrder.grossAmount)}</td>
        </tr>
        <tr>
          <td style="padding:4px 0;color:#bfb8aa;">Platform Commission (${commissionPct}%)</td>
          <td align="right" style="padding:4px 0;color:#f87171;">-${formatMoney(shopOrder.commissionFee)}</td>
        </tr>
        <tr>
          <td style="padding:10px 0 0;border-top:1px solid rgba(255,255,255,0.12);font-size:16px;font-weight:700;color:#ffffff;">Your Net Payout</td>
          <td align="right" style="padding:10px 0 0;border-top:1px solid rgba(255,255,255,0.12);font-size:18px;font-weight:700;color:#4ade80;">${formatMoney(shopOrder.netPayout)}</td>
        </tr>
      </table>
    `;

    const html = renderEmailShell({
        eyebrow: 'ÉTERNELLE GEMS • SELLER ORDER ALERT',
        title: `New Order for ${shopOrder.shopName}`,
        subtitle: `Sub-Order ${shopOrder.subOrderNumber}`,
        bodyHtml,
        footerNote: 'Sign in to your Seller Portal on Éternelle Gems to mark this order as Confirmed, Shipped, or Delivered.'
    });

    const dispatch = await sendMail({
        to: sellerEmail,
        subject,
        html,
        text
    });

    const notification = await Notification.create({
        recipientId: shopOrder.sellerId,
        shopId: shopOrder.shopId,
        orderId: shopOrder.orderId,
        shopOrderId: shopOrder._id,
        channel: 'EMAIL',
        type: 'NEW_ORDER',
        title: `New Order ${shopOrder.subOrderNumber} — ${shopOrder.shopName}`,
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
    const label = shopName || 'Éternelle Gems';
    const subject = `Email Order Alerts Verified — ${label}`;
    const text = [
        `ÉTERNELLE GEMS — TEST EMAIL`,
        ``,
        `Hello ${recipientName || label},`,
        `Your order notification email (${to}) is active and ready to receive instant order confirmations for ${label}.`
    ].join('\n');

    const bodyHtml = `
      <p style="margin:0 0 14px;">Hello <strong>${escapeHtml(recipientName || label)}</strong>,</p>
      <p style="margin:0 0 14px;">This test email confirms that your inbox (<strong>${escapeHtml(to)}</strong>) is configured to receive instant order alerts for <strong>${escapeHtml(label)}</strong>.</p>
      <div style="padding:14px 16px;background-color:#15221a;border:1px solid rgba(74,222,128,0.35);border-radius:10px;color:#86efac;font-weight:600;">
        ✓ Email notifications are active and working properly.
      </div>
    `;

    const html = renderEmailShell({
        eyebrow: 'ÉTERNELLE GEMS • EMAIL CHECK',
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
        title: `Test Email — ${label}`,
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
