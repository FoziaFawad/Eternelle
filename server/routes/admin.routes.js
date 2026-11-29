const express = require('express');
const { User, USER_ROLES, USER_STATUS } = require('../models/User');
const { Shop, SHOP_STATUS } = require('../models/Shop');
const { Product } = require('../models/Product');
const { Category } = require('../models/Category');
const { Order } = require('../models/Order');
const { ShopOrder } = require('../models/ShopOrder');
const { PlatformSetting } = require('../models/PlatformSetting');
const { AuditLog } = require('../models/AuditLog');
const { authenticate, requireRole } = require('../middleware/auth');
const { asyncHandler, HttpError } = require('../middleware/security');
const { isValidObjectId } = require('../middleware/validate');
const { recordAudit } = require('../services/auditService');
const { getWhatsAppConfigStatus } = require('../services/whatsappService');

const router = express.Router();

router.use(authenticate, requireRole(USER_ROLES.ADMIN));

router.get(
    '/overview',
    asyncHandler(async (_req, res) => {
        const [
            usersCount,
            buyersCount,
            sellersCount,
            shops,
            productsCount,
            categoriesCount,
            orderAgg,
            settings,
            recentLogs
        ] = await Promise.all([
            User.countDocuments(),
            User.countDocuments({ role: USER_ROLES.BUYER }),
            User.countDocuments({ role: USER_ROLES.SELLER }),
            Shop.find().populate('categoryId', 'name').populate('ownerId', 'name email whatsappNumber').sort({ createdAt: -1 }),
            Product.countDocuments(),
            Category.countDocuments({ isActive: true }),
            Order.aggregate([
                {
                    $group: {
                        _id: null,
                        totalOrders: { $sum: 1 },
                        gmv: { $sum: '$total' },
                        commissionEarned: { $sum: '$commissionTotal' }
                    }
                }
            ]),
            PlatformSetting.getGlobal(),
            AuditLog.find().sort({ createdAt: -1 }).limit(25)
        ]);

        const agg = orderAgg[0] || { totalOrders: 0, gmv: 0, commissionEarned: 0 };

        return res.json({
            kpis: {
                gmv: agg.gmv,
                commissionEarned: agg.commissionEarned,
                totalOrders: agg.totalOrders,
                usersCount,
                buyersCount,
                sellersCount,
                totalShops: shops.length,
                verifiedShops: shops.filter((s) => s.status === SHOP_STATUS.VERIFIED).length,
                pendingShops: shops.filter((s) => s.status === SHOP_STATUS.PENDING_REVIEW).length,
                productsCount,
                categoriesCount
            },
            settings: {
                commissionRate: settings.commissionRate,
                listingFee: settings.listingFee,
                currency: settings.currency,
                supportedMetals: settings.supportedMetals
            },
            shops: shops.map((s) => ({
                ...s.toJSON(),
                categoryName: s.categoryId ? s.categoryId.name : '',
                ownerName: s.ownerId ? s.ownerId.name : '',
                ownerEmail: s.ownerId ? s.ownerId.email : ''
            })),
            recentLogs: recentLogs.map((l) => l.toJSON()),
            whatsappGateway: getWhatsAppConfigStatus()
        });
    })
);

router.get(
    '/users',
    asyncHandler(async (_req, res) => {
        const users = await User.find().sort({ createdAt: -1 });
        return res.json({ users: users.map((u) => u.toSafeJSON()) });
    })
);

router.patch(
    '/users/:id/status',
    asyncHandler(async (req, res) => {
        if (!isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid user ID.');
        const { status } = req.body || {};
        if (!Object.values(USER_STATUS).includes(status)) {
            throw new HttpError(400, 'Status must be ACTIVE or SUSPENDED.');
        }

        const user = await User.findById(req.params.id);
        if (!user) throw new HttpError(404, 'User not found.');
        if (String(user._id) === String(req.user._id)) {
            throw new HttpError(400, 'You cannot suspend your own administrator account.');
        }

        user.status = status;
        await user.save();

        await recordAudit({
            actor: req.user,
            action: `USER_${status}`,
            targetType: 'User',
            targetId: user._id,
            targetLabel: user.email,
            ipAddress: req.ip
        });

        return res.json({ message: `${user.name} set to ${status}.`, user: user.toSafeJSON() });
    })
);

router.get(
    '/orders',
    asyncHandler(async (_req, res) => {
        const shopOrders = await ShopOrder.find().sort({ createdAt: -1 }).limit(100);
        return res.json({ orders: shopOrders.map((o) => o.toJSON()) });
    })
);

router.patch(
    '/settings',
    asyncHandler(async (req, res) => {
        const { commissionRate, listingFee } = req.body || {};
        const settings = await PlatformSetting.getGlobal();

        if (commissionRate !== undefined) {
            const r = Number(commissionRate);
            if (!Number.isFinite(r) || r < 0 || r > 50) {
                throw new HttpError(400, 'Commission rate must be between 0% and 50%.');
            }
            settings.commissionRate = r;
        }
        if (listingFee !== undefined) {
            const f = Number(listingFee);
            if (!Number.isFinite(f) || f < 0) {
                throw new HttpError(400, 'Listing fee must be >= 0.');
            }
            settings.listingFee = f;
        }

        await settings.save();

        await recordAudit({
            actor: req.user,
            action: 'SETTINGS_UPDATED',
            targetType: 'PlatformSetting',
            targetLabel: 'Global Commission & Fees',
            details: `Commission ${settings.commissionRate}%, Listing Fee $${settings.listingFee}`,
            ipAddress: req.ip
        });

        return res.json({
            message: 'Platform settings saved to MongoDB.',
            settings: {
                commissionRate: settings.commissionRate,
                listingFee: settings.listingFee,
                currency: settings.currency,
                supportedMetals: settings.supportedMetals
            }
        });
    })
);

module.exports = router;
