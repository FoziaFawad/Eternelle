const express = require('express');
const { Notification } = require('../models/Notification');
const { Shop } = require('../models/Shop');
const { USER_ROLES } = require('../models/User');
const { authenticate, requireRole } = require('../middleware/auth');
const { asyncHandler, HttpError } = require('../middleware/security');
const { isValidObjectId } = require('../middleware/validate');
const { sendTestEmail, getEmailConfigStatus } = require('../services/emailService');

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
            emailGateway: getEmailConfigStatus()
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
    '/test-email',
    authenticate,
    requireRole(USER_ROLES.SELLER),
    asyncHandler(async (req, res) => {
        const shop = await Shop.findOne({ ownerId: req.user._id });
        const targetEmail = (shop && shop.contactEmail) || req.user.email;
        if (!targetEmail) {
            throw new HttpError(400, 'No email address configured on your seller account.');
        }

        const shopLabel = shop ? shop.name : `${req.user.name}'s Atelier`;

        const { dispatch, notification } = await sendTestEmail({
            to: targetEmail,
            recipientName: req.user.name,
            shopName: shopLabel,
            recipientId: req.user._id,
            shopId: shop ? shop._id : null
        });

        return res.json({
            message:
                dispatch.status === 'SENT'
                    ? `Test email sent to ${dispatch.recipientEmail}!`
                    : `Could not send test email: ${dispatch.error}`,
            dispatch,
            notification: notification.toJSON(),
            emailGateway: getEmailConfigStatus()
        });
    })
);

module.exports = router;
