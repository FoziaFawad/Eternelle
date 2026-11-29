const express = require('express');
const { User, USER_ROLES, USER_STATUS } = require('../models/User');
const { Shop, SHOP_STATUS } = require('../models/Shop');
const { Product } = require('../models/Product');
const { Category, CATEGORY_TYPES } = require('../models/Category');
const { Cart } = require('../models/Cart');
const { Notification } = require('../models/Notification');
const { RefreshToken } = require('../models/RefreshToken');
const { Order } = require('../models/Order');
const { ShopOrder } = require('../models/ShopOrder');
const { PlatformSetting } = require('../models/PlatformSetting');
const { AuditLog } = require('../models/AuditLog');
const { authenticate, requireRole } = require('../middleware/auth');
const { asyncHandler, HttpError } = require('../middleware/security');
const {
    isValidObjectId,
    validateEmail,
    validatePasswordStrength,
    normalizeWhatsAppNumber,
    sanitizeImageUrl
} = require('../middleware/validate');
const { revokeAllUserSessions } = require('../services/tokenService');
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
            adminsCount,
            bannedUsersCount,
            shops,
            productCountsByShop,
            productsCount,
            categoriesCount,
            orderAgg,
            settings,
            recentLogs
        ] = await Promise.all([
            User.countDocuments(),
            User.countDocuments({ role: USER_ROLES.BUYER }),
            User.countDocuments({ role: USER_ROLES.SELLER }),
            User.countDocuments({ role: USER_ROLES.ADMIN }),
            User.countDocuments({ status: USER_STATUS.BANNED }),
            Shop.find()
                .populate('categoryId', 'name slug')
                .populate('ownerId', 'name email whatsappNumber')
                .sort({ createdAt: -1 }),
            Product.aggregate([{ $group: { _id: '$shopId', count: { $sum: 1 } } }]),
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

        const prodCountMap = new Map(productCountsByShop.map((c) => [String(c._id), c.count]));
        const agg = orderAgg[0] || { totalOrders: 0, gmv: 0, commissionEarned: 0 };

        return res.json({
            kpis: {
                gmv: agg.gmv,
                commissionEarned: agg.commissionEarned,
                totalOrders: agg.totalOrders,
                usersCount,
                buyersCount,
                sellersCount,
                adminsCount,
                bannedUsersCount,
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
            shops: shops.map((s) => {
                const json = s.toJSON();
                return {
                    ...json,
                    categoryId: s.categoryId ? String(s.categoryId._id || s.categoryId) : '',
                    categoryName: s.categoryId ? s.categoryId.name : '',
                    ownerId: s.ownerId ? String(s.ownerId._id || s.ownerId) : '',
                    ownerName: s.ownerId ? s.ownerId.name : '',
                    ownerEmail: s.ownerId ? s.ownerId.email : '',
                    productCount: prodCountMap.get(json.id) || 0
                };
            }),
            recentLogs: recentLogs.map((l) => l.toJSON()),
            whatsappGateway: getWhatsAppConfigStatus()
        });
    })
);

/* ================= ADMIN SHOP EDIT & DELETE ================= */
router.patch(
    '/shops/:id',
    asyncHandler(async (req, res) => {
        if (!isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid shop ID.');
        const shop = await Shop.findById(req.params.id);
        if (!shop) throw new HttpError(404, 'Shop not found.');

        const {
            name,
            categoryId,
            origin,
            description,
            specialties,
            whatsappNumber,
            contactEmail,
            address,
            banner,
            status,
            rating
        } = req.body || {};

        if (name !== undefined) {
            const cleanName = String(name).trim();
            if (cleanName.length < 2 || cleanName.length > 120) {
                throw new HttpError(400, 'Shop name must be between 2 and 120 characters.');
            }
            shop.name = cleanName;
        }
        if (categoryId !== undefined) {
            if (!isValidObjectId(categoryId)) throw new HttpError(400, 'Invalid shop category.');
            const cat = await Category.findOne({ _id: categoryId, type: CATEGORY_TYPES.SHOP });
            if (!cat) throw new HttpError(400, 'Shop category not found.');
            shop.categoryId = cat._id;
        }
        if (origin !== undefined && String(origin).trim()) shop.origin = String(origin).trim();
        if (description !== undefined) {
            const cleanDesc = String(description).trim();
            if (cleanDesc.length < 10) throw new HttpError(400, 'Description must be at least 10 characters.');
            shop.description = cleanDesc;
        }
        if (specialties !== undefined) {
            shop.specialties = Array.isArray(specialties)
                ? specialties.map((s) => String(s).trim()).filter(Boolean).slice(0, 8)
                : String(specialties)
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean)
                      .slice(0, 8);
        }
        if (whatsappNumber !== undefined && String(whatsappNumber).trim()) {
            const wa = normalizeWhatsAppNumber(whatsappNumber);
            if (!wa.valid) throw new HttpError(400, wa.message);
            shop.whatsappNumber = wa.e164;
        }
        if (contactEmail !== undefined) shop.contactEmail = String(contactEmail).trim().toLowerCase();
        if (address !== undefined) shop.address = String(address).trim();
        if (banner !== undefined) shop.banner = sanitizeImageUrl(banner, shop.banner);
        if (status !== undefined) {
            if (!Object.values(SHOP_STATUS).includes(status)) {
                throw new HttpError(400, `Status must be one of: ${Object.values(SHOP_STATUS).join(', ')}`);
            }
            shop.status = status;
        }
        if (rating !== undefined && Number.isFinite(Number(rating))) {
            shop.rating = Math.max(0, Math.min(5, Number(rating)));
        }

        await shop.save();
        await shop.populate('categoryId', 'name slug');
        await shop.populate('ownerId', 'name email');

        await recordAudit({
            actor: req.user,
            action: 'ADMIN_SHOP_UPDATED',
            targetType: 'Shop',
            targetId: shop._id,
            targetLabel: shop.name,
            details: `Updated shop "${shop.name}" (Status: ${shop.status})`,
            ipAddress: req.ip
        });

        const json = shop.toJSON();
        return res.json({
            message: `Shop "${shop.name}" updated successfully.`,
            shop: {
                ...json,
                categoryId: shop.categoryId ? String(shop.categoryId._id || shop.categoryId) : '',
                categoryName: shop.categoryId ? shop.categoryId.name : '',
                ownerName: shop.ownerId ? shop.ownerId.name : '',
                ownerEmail: shop.ownerId ? shop.ownerId.email : ''
            }
        });
    })
);

router.delete(
    '/shops/:id',
    asyncHandler(async (req, res) => {
        if (!isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid shop ID.');
        const shop = await Shop.findById(req.params.id);
        if (!shop) throw new HttpError(404, 'Shop not found.');

        const shopProductIds = await Product.find({ shopId: shop._id }).distinct('_id');
        if (shopProductIds.length > 0) {
            await Product.deleteMany({ _id: { $in: shopProductIds } });
            await Cart.updateMany({}, { $pull: { items: { productId: { $in: shopProductIds } } } });
        }

        const shopName = shop.name;
        await shop.deleteOne();

        await recordAudit({
            actor: req.user,
            action: 'ADMIN_SHOP_DELETED',
            targetType: 'Shop',
            targetId: shop._id,
            targetLabel: shopName,
            details: `Deleted shop "${shopName}" and ${shopProductIds.length} linked product(s).`,
            ipAddress: req.ip
        });

        return res.json({
            message: `Shop "${shopName}" and ${shopProductIds.length} product(s) permanently deleted.`,
            deletedProductsCount: shopProductIds.length
        });
    })
);

/* ================= ADMIN USER MANAGEMENT SYSTEM ================= */
router.get(
    '/users',
    asyncHandler(async (_req, res) => {
        const [users, shops] = await Promise.all([
            User.find().sort({ createdAt: -1 }),
            Shop.find().select('ownerId name slug status')
        ]);

        const shopByOwner = new Map(shops.map((s) => [String(s.ownerId), s]));

        return res.json({
            users: users.map((u) => {
                const safe = u.toSafeJSON();
                const ownedShop = shopByOwner.get(safe.id);
                return {
                    ...safe,
                    shopId: ownedShop ? ownedShop._id.toString() : null,
                    shopName: ownedShop ? ownedShop.name : '',
                    shopStatus: ownedShop ? ownedShop.status : ''
                };
            })
        });
    })
);

router.post(
    '/users',
    asyncHandler(async (req, res) => {
        const { name, email, password, role, whatsappNumber, phone, shippingAddress } = req.body || {};

        const cleanName = String(name || '').trim();
        const cleanEmail = String(email || '').trim().toLowerCase();
        const cleanRole = String(role || USER_ROLES.ADMIN).trim().toUpperCase();

        if (cleanName.length < 2 || cleanName.length > 100) {
            throw new HttpError(400, 'Full name must be between 2 and 100 characters.');
        }
        if (!validateEmail(cleanEmail)) {
            throw new HttpError(400, 'Please enter a valid email address.');
        }
        if (!Object.values(USER_ROLES).includes(cleanRole)) {
            throw new HttpError(400, `Role must be one of: ${Object.values(USER_ROLES).join(', ')}`);
        }

        const pwCheck = validatePasswordStrength(password);
        if (!pwCheck.valid) {
            throw new HttpError(400, pwCheck.message);
        }

        let cleanWa = '';
        if (cleanRole === USER_ROLES.SELLER) {
            const waCheck = normalizeWhatsAppNumber(whatsappNumber);
            if (!waCheck.valid) throw new HttpError(400, waCheck.message);
            cleanWa = waCheck.e164;
        } else if (whatsappNumber && String(whatsappNumber).trim()) {
            const waCheck = normalizeWhatsAppNumber(whatsappNumber);
            if (!waCheck.valid) throw new HttpError(400, waCheck.message);
            cleanWa = waCheck.e164;
        }

        if (await User.exists({ email: cleanEmail })) {
            throw new HttpError(409, 'A user with this email already exists.');
        }

        const passwordHash = await User.hashPassword(password);
        const created = await User.create({
            name: cleanName,
            email: cleanEmail,
            passwordHash,
            role: cleanRole,
            whatsappNumber: cleanWa,
            phone: String(phone || cleanWa || '').trim(),
            shippingAddress: String(shippingAddress || '').trim(),
            status: USER_STATUS.ACTIVE
        });

        await recordAudit({
            actor: req.user,
            action: 'ADMIN_USER_CREATED',
            targetType: 'User',
            targetId: created._id,
            targetLabel: `${created.email} (${created.role})`,
            details: `Admin created ${created.role} account for ${created.name}`,
            ipAddress: req.ip
        });

        return res.status(201).json({
            message: `${created.role} account created for ${created.name}.`,
            user: created.toSafeJSON()
        });
    })
);

router.patch(
    '/users/:id',
    asyncHandler(async (req, res) => {
        if (!isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid user ID.');
        const user = await User.findById(req.params.id);
        if (!user) throw new HttpError(404, 'User not found.');

        const isSelf = String(user._id) === String(req.user._id);
        const { name, email, role, status, banReason, whatsappNumber, phone, shippingAddress } = req.body || {};

        if (name !== undefined) {
            const cleanName = String(name).trim();
            if (cleanName.length < 2 || cleanName.length > 100) {
                throw new HttpError(400, 'Name must be between 2 and 100 characters.');
            }
            user.name = cleanName;
        }

        if (email !== undefined) {
            const cleanEmail = String(email).trim().toLowerCase();
            if (!validateEmail(cleanEmail)) throw new HttpError(400, 'Invalid email address.');
            if (cleanEmail !== user.email && (await User.exists({ email: cleanEmail }))) {
                throw new HttpError(409, 'Another user already uses that email address.');
            }
            user.email = cleanEmail;
        }

        const prevRole = user.role;
        if (role !== undefined) {
            const nextRole = String(role).trim().toUpperCase();
            if (!Object.values(USER_ROLES).includes(nextRole)) {
                throw new HttpError(400, `Role must be one of: ${Object.values(USER_ROLES).join(', ')}`);
            }
            if (isSelf && nextRole !== USER_ROLES.ADMIN) {
                throw new HttpError(400, 'You cannot remove your own ADMIN role.');
            }
            if (prevRole === USER_ROLES.ADMIN && nextRole !== USER_ROLES.ADMIN) {
                const otherAdmins = await User.countDocuments({
                    _id: { $ne: user._id },
                    role: USER_ROLES.ADMIN,
                    status: USER_STATUS.ACTIVE
                });
                if (otherAdmins === 0) {
                    throw new HttpError(400, 'Cannot demote the last active administrator.');
                }
            }
            user.role = nextRole;
        }

        if (whatsappNumber !== undefined) {
            const trimmed = String(whatsappNumber).trim();
            if (trimmed) {
                const wa = normalizeWhatsAppNumber(trimmed);
                if (!wa.valid) throw new HttpError(400, wa.message);
                user.whatsappNumber = wa.e164;
            } else {
                user.whatsappNumber = '';
            }
        }
        if (phone !== undefined) user.phone = String(phone).trim().slice(0, 40);
        if (shippingAddress !== undefined) user.shippingAddress = String(shippingAddress).trim().slice(0, 300);

        if (status !== undefined) {
            const nextStatus = String(status).trim().toUpperCase();
            if (!Object.values(USER_STATUS).includes(nextStatus)) {
                throw new HttpError(400, `Status must be one of: ${Object.values(USER_STATUS).join(', ')}`);
            }
            if (isSelf && nextStatus !== USER_STATUS.ACTIVE) {
                throw new HttpError(400, 'You cannot ban or suspend your own administrator account.');
            }
            user.status = nextStatus;
            if (nextStatus === USER_STATUS.BANNED) {
                user.banReason = String(banReason || 'Policy violation').trim().slice(0, 300);
                user.bannedAt = new Date();
                await revokeAllUserSessions(user._id);
                await Shop.updateOne({ ownerId: user._id }, { $set: { status: SHOP_STATUS.SUSPENDED } });
            } else if (nextStatus === USER_STATUS.SUSPENDED) {
                await revokeAllUserSessions(user._id);
            } else {
                user.banReason = '';
                user.bannedAt = null;
            }
        } else if (banReason !== undefined && user.status === USER_STATUS.BANNED) {
            user.banReason = String(banReason).trim().slice(0, 300);
        }

        await user.save();

        await recordAudit({
            actor: req.user,
            action: 'ADMIN_USER_UPDATED',
            targetType: 'User',
            targetId: user._id,
            targetLabel: user.email,
            details: `Role: ${prevRole} -> ${user.role}, Status: ${user.status}`,
            ipAddress: req.ip
        });

        return res.json({
            message: `User "${user.name}" updated.`,
            user: user.toSafeJSON()
        });
    })
);

router.patch(
    '/users/:id/role',
    asyncHandler(async (req, res) => {
        if (!isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid user ID.');
        const nextRole = String((req.body && req.body.role) || '').trim().toUpperCase();
        if (!Object.values(USER_ROLES).includes(nextRole)) {
            throw new HttpError(400, `Role must be one of: ${Object.values(USER_ROLES).join(', ')}`);
        }

        const user = await User.findById(req.params.id);
        if (!user) throw new HttpError(404, 'User not found.');
        if (String(user._id) === String(req.user._id) && nextRole !== USER_ROLES.ADMIN) {
            throw new HttpError(400, 'You cannot demote your own administrator account.');
        }

        if (user.role === USER_ROLES.ADMIN && nextRole !== USER_ROLES.ADMIN) {
            const otherAdmins = await User.countDocuments({
                _id: { $ne: user._id },
                role: USER_ROLES.ADMIN,
                status: USER_STATUS.ACTIVE
            });
            if (otherAdmins === 0) {
                throw new HttpError(400, 'Cannot demote the last active administrator.');
            }
        }

        const prevRole = user.role;
        user.role = nextRole;
        await user.save();

        await recordAudit({
            actor: req.user,
            action: 'USER_ROLE_CHANGED',
            targetType: 'User',
            targetId: user._id,
            targetLabel: user.email,
            details: `Changed role from ${prevRole} to ${nextRole}`,
            ipAddress: req.ip
        });

        return res.json({
            message: `${user.name} is now ${nextRole}.`,
            user: user.toSafeJSON()
        });
    })
);

router.patch(
    '/users/:id/status',
    asyncHandler(async (req, res) => {
        if (!isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid user ID.');
        const { status, banReason } = req.body || {};
        const nextStatus = String(status || '').trim().toUpperCase();
        if (!Object.values(USER_STATUS).includes(nextStatus)) {
            throw new HttpError(400, 'Status must be ACTIVE, SUSPENDED, or BANNED.');
        }

        const user = await User.findById(req.params.id);
        if (!user) throw new HttpError(404, 'User not found.');
        if (String(user._id) === String(req.user._id)) {
            throw new HttpError(400, 'You cannot ban or suspend your own administrator account.');
        }

        user.status = nextStatus;
        if (nextStatus === USER_STATUS.BANNED) {
            user.banReason = String(banReason || 'Banned by platform administrator').trim().slice(0, 300);
            user.bannedAt = new Date();
            await revokeAllUserSessions(user._id);
            await Shop.updateOne({ ownerId: user._id }, { $set: { status: SHOP_STATUS.SUSPENDED } });
        } else if (nextStatus === USER_STATUS.SUSPENDED) {
            await revokeAllUserSessions(user._id);
        } else {
            user.banReason = '';
            user.bannedAt = null;
        }
        await user.save();

        await recordAudit({
            actor: req.user,
            action: `USER_${nextStatus}`,
            targetType: 'User',
            targetId: user._id,
            targetLabel: user.email,
            details: nextStatus === USER_STATUS.BANNED ? `Banned. Reason: ${user.banReason}` : `Set status to ${nextStatus}`,
            ipAddress: req.ip
        });

        return res.json({
            message:
                nextStatus === USER_STATUS.BANNED
                    ? `${user.name} has been banned and all active sessions revoked.`
                    : `${user.name} set to ${nextStatus}.`,
            user: user.toSafeJSON()
        });
    })
);

router.delete(
    '/users/:id',
    asyncHandler(async (req, res) => {
        if (!isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid user ID.');
        const user = await User.findById(req.params.id);
        if (!user) throw new HttpError(404, 'User not found.');

        if (String(user._id) === String(req.user._id)) {
            throw new HttpError(400, 'You cannot delete your own administrator account.');
        }

        if (user.role === USER_ROLES.ADMIN) {
            const otherAdmins = await User.countDocuments({
                _id: { $ne: user._id },
                role: USER_ROLES.ADMIN,
                status: USER_STATUS.ACTIVE
            });
            if (otherAdmins === 0) {
                throw new HttpError(400, 'Cannot delete the last active administrator.');
            }
        }

        // Clean cascade for seller shop + products + user sessions/cart/notifications
        let deletedShopName = '';
        let deletedProductsCount = 0;
        const ownedShop = await Shop.findOne({ ownerId: user._id });
        if (ownedShop) {
            deletedShopName = ownedShop.name;
            const prodIds = await Product.find({ shopId: ownedShop._id }).distinct('_id');
            deletedProductsCount = prodIds.length;
            if (prodIds.length > 0) {
                await Product.deleteMany({ _id: { $in: prodIds } });
                await Cart.updateMany({}, { $pull: { items: { productId: { $in: prodIds } } } });
            }
            await ownedShop.deleteOne();
        }

        await Promise.all([
            RefreshToken.deleteMany({ userId: user._id }),
            Cart.deleteMany({ userId: user._id }),
            Notification.deleteMany({ recipientId: user._id }),
            user.deleteOne()
        ]);

        await recordAudit({
            actor: req.user,
            action: 'ADMIN_USER_DELETED',
            targetType: 'User',
            targetId: user._id,
            targetLabel: `${user.email} (${user.role})`,
            details: deletedShopName
                ? `Deleted user and owned shop "${deletedShopName}" (${deletedProductsCount} products).`
                : `Permanently deleted ${user.role} user "${user.name}".`,
            ipAddress: req.ip
        });

        return res.json({
            message: deletedShopName
                ? `User "${user.name}", shop "${deletedShopName}", and ${deletedProductsCount} product(s) deleted.`
                : `User "${user.name}" permanently deleted from MongoDB.`
        });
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
