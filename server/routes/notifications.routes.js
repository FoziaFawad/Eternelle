const express = require('express');
const { Notification } = require('../models/Notification');
const { Shop } = require('../models/Shop');
const { USER_ROLES } = require('../models/User');
const { authenticate, requireRole } = require('../middleware/auth');
const { asyncHandler, HttpError } = require('../middleware/security');
const { isValidObjectId } = require('../middleware/validate');
const { sendWhatsAppMessage, getWhatsAppConfigStatus } = require('../services/whatsappService');

const router = express.Router();

router.get(
    '/',
    authenticate,
    asyncHandler(async (req, res) => {
        const notifications = await Notification.find({ recipientId: req.user._id })
            .sort({ createdAt: -1 })
            .limit(50);

        return res.json({
            notifications: notifications.map((n) => n.toJSON()),
            whatsappGateway: getWhatsAppConfigStatus()
        });
    })
);

router.patch(
    '/read-all',
    authenticate,
    asyncHandler(async (req, res) => {
        await Notification.updateMany(
            { recipientId: req.user._id, read: false },
            { $set: { read: true } }
        );
        return res.json({ message: 'All notifications marked as read.' });
    })
);

router.patch(
    '/:id/read',
    authenticate,
    asyncHandler(async (req, res) => {
        if (!isValidObjectId(req.params.id)) {
            throw new HttpError(400, 'Invalid notification ID.');
        }
        const notif = await Notification.findOneAndUpdate(
            { _id: req.params.id, recipientId: req.user._id },
            { $set: { read: true } },
            { new: true }
        );
        if (!notif) throw new HttpError(404, 'Notification not found.');
        return res.json({ notification: notif.toJSON() });
    })
);

router.post(
    '/test-whatsapp',
    authenticate,
    requireRole(USER_ROLES.SELLER),
    asyncHandler(async (req, res) => {
        const shop = await Shop.findOne({ ownerId: req.user._id });
        const targetNumber = (shop && shop.whatsappNumber) || req.user.whatsappNumber;
        if (!targetNumber) {
            throw new HttpError(400, 'No WhatsApp number configured on your seller account.');
        }

        const shopLabel = shop ? shop.name : `${req.user.name}'s Atelier`;
        const messageText = [
            `✨ *ÉTERNELLE GEMS — WHATSAPP TEST ALERT* ✨`,
            ``,
            `Hello ${req.user.name},`,
            `Your WhatsApp order notification channel for *${shopLabel}* is connected to *${targetNumber}*.`,
            `Whenever a buyer places an order on your shop, full order details will be sent here automatically.`
        ].join('\n');

        const dispatch = await sendWhatsAppMessage({
            recipientNumber: targetNumber,
            messageText,
            metadata: {
                type: 'TEST_ALERT',
                sellerId: req.user._id.toString(),
                sellerName: req.user.name,
                shopName: shopLabel
            }
        });

        const notif = await Notification.create({
            recipientId: req.user._id,
            shopId: shop ? shop._id : null,
            channel: 'WHATSAPP',
            type: 'TEST_ALERT',
            title: `Test WhatsApp Alert (${dispatch.status})`,
            message: messageText,
            recipientNumber: dispatch.recipientNumber,
            deliveryStatus: dispatch.status,
            provider: dispatch.provider,
            providerMessageId: dispatch.providerMessageId,
            waLink: dispatch.waLink,
            error: dispatch.error
        });

        return res.json({
            message:
                dispatch.status === 'SENT'
                    ? `Test WhatsApp message delivered to ${dispatch.recipientNumber} via ${dispatch.provider}!`
                    : dispatch.status === 'READY_LINK'
                        ? `Test alert logged! Open the WhatsApp link below or add API credentials in .env for hands-free background delivery.`
                        : `Dispatch error: ${dispatch.error}`,
            dispatch,
            notification: notif.toJSON(),
            whatsappGateway: getWhatsAppConfigStatus()
        });
    })
);

module.exports = router;
