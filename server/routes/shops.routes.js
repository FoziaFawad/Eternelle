const express = require('express');
const { Shop, SHOP_STATUS } = require('../models/Shop');
const { Category, CATEGORY_TYPES } = require('../models/Category');
const { Product, PRODUCT_STATUS } = require('../models/Product');
const { ShopOrder } = require('../models/ShopOrder');
const { Notification } = require('../models/Notification');
const { USER_ROLES } = require('../models/User');
const { authenticate, optionalAuth, requireRole } = require('../middleware/auth');
const { asyncHandler, HttpError } = require('../middleware/security');
const {
    slugify,
    isValidObjectId,
    normalizeWhatsAppNumber,
    sanitizeImageUrl
} = require('../middleware/validate');
const { recordAudit } = require('../services/auditService');
const { getWhatsAppConfigStatus } = require('../services/whatsappService');

const router = express.Router();

function formatShop(shopDoc, productCount = 0) {
    const json = shopDoc.toJSON ? shopDoc.toJSON() : { ...shopDoc };
    const cat = shopDoc.categoryId && typeof shopDoc.categoryId === 'object' ? shopDoc.categoryId : null;
    const owner = shopDoc.ownerId && typeof shopDoc.ownerId === 'object' ? shopDoc.ownerId : null;
    return {
        ...json,
        categoryId: cat ? (cat.id || String(cat._id)) : String(json.categoryId || ''),
        categoryName: cat ? cat.name : '',
        categorySlug: cat ? cat.slug : '',
        ownerName: owner ? owner.name : '',
        productCount
    };
}

router.get(
    '/',
    optionalAuth,
    asyncHandler(async (req, res) => {
        const { category, search, includeSuspended } = req.query;
        const isAdmin = req.user && req.user.role === USER_ROLES.ADMIN;

        const filter = {};
        if (!(isAdmin && includeSuspended === 'true')) {
            filter.status = { $ne: SHOP_STATUS.SUSPENDED };
        }

        if (category && category !== 'all' && category !== 'All Ateliers') {
            if (isValidObjectId(category)) {
                filter.categoryId = category;
            } else {
                const catDoc = await Category.findOne({
                    type: CATEGORY_TYPES.SHOP,
                    $or: [{ slug: String(category).toLowerCase() }, { name: category }]
                });
                if (catDoc) filter.categoryId = catDoc._id;
                else return res.json({ shops: [] });
            }
        }

        if (search && String(search).trim()) {
            const q = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            filter.$or = [
                { name: new RegExp(q, 'i') },
                { origin: new RegExp(q, 'i') },
                { description: new RegExp(q, 'i') },
                { specialties: new RegExp(q, 'i') }
            ];
        }

        const shops = await Shop.find(filter)
            .populate('categoryId', 'name slug label')
            .populate('ownerId', 'name email')
            .sort({ status: -1, rating: -1, createdAt: -1 });

        const counts = await Product.aggregate([
            { $match: { status: PRODUCT_STATUS.APPROVED } },
            { $group: { _id: '$shopId', count: { $sum: 1 } } }
        ]);
        const countMap = new Map(counts.map((c) => [String(c._id), c.count]));

        return res.json({
            shops: shops.map((s) => formatShop(s, countMap.get(String(s._id)) || 0))
        });
    })
);

router.get(
    '/me',
    authenticate,
    requireRole(USER_ROLES.SELLER),
    asyncHandler(async (req, res) => {
        const shop = await Shop.findOne({ ownerId: req.user._id }).populate(
            'categoryId',
            'name slug label'
        );

        if (!shop) {
            return res.json({
                shop: null,
                stats: null,
                whatsappGateway: getWhatsAppConfigStatus()
            });
        }

        const [productCount, orderAgg, pendingOrders, waAlertsCount] = await Promise.all([
            Product.countDocuments({ shopId: shop._id }),
            ShopOrder.aggregate([
                { $match: { shopId: shop._id } },
                {
                    $group: {
                        _id: null,
                        totalOrders: { $sum: 1 },
                        grossRevenue: { $sum: '$grossAmount' },
                        netPayout: { $sum: '$netPayout' }
                    }
                }
            ]),
            ShopOrder.countDocuments({ shopId: shop._id, status: 'Processing' }),
            Notification.countDocuments({ shopId: shop._id, channel: 'WHATSAPP' })
        ]);

        const agg = orderAgg[0] || { totalOrders: 0, grossRevenue: 0, netPayout: 0 };

        return res.json({
            shop: formatShop(shop, productCount),
            stats: {
                productCount,
                totalOrders: agg.totalOrders,
                pendingOrders,
                grossRevenue: agg.grossRevenue,
                netPayout: agg.netPayout,
                waAlertsCount
            },
            whatsappGateway: getWhatsAppConfigStatus()
        });
    })
);

router.post(
    '/',
    authenticate,
    requireRole(USER_ROLES.SELLER),
    asyncHandler(async (req, res) => {
        const existingShop = await Shop.findOne({ ownerId: req.user._id });
        if (existingShop) {
            throw new HttpError(409, 'You already have an active shop. Manage it from your Seller Dashboard.');
        }

        const {
            name,
            categoryId,
            origin,
            description,
            specialties,
            banner,
            whatsappNumber,
            contactEmail,
            address
        } = req.body || {};

        const cleanName = String(name || '').trim();
        const cleanOrigin = String(origin || '').trim();
        const cleanDesc = String(description || '').trim();

        if (cleanName.length < 2 || cleanName.length > 120) {
            throw new HttpError(400, 'Shop name must be between 2 and 120 characters.');
        }
        if (!cleanOrigin) {
            throw new HttpError(400, 'Origin city / location is required.');
        }
        if (cleanDesc.length < 10) {
            throw new HttpError(400, 'Please provide a shop description of at least 10 characters.');
        }

        if (!isValidObjectId(categoryId)) {
            throw new HttpError(400, 'Please select a valid shop category.');
        }
        const category = await Category.findOne({
            _id: categoryId,
            type: CATEGORY_TYPES.SHOP,
            isActive: true
        });
        if (!category) {
            throw new HttpError(400, 'Selected shop category does not exist.');
        }

        const rawWa = String(whatsappNumber || req.user.whatsappNumber || '').trim();
        const waCheck = normalizeWhatsAppNumber(rawWa);
        if (!waCheck.valid) {
            throw new HttpError(400, waCheck.message);
        }

        let baseSlug = slugify(cleanName);
        let uniqueSlug = baseSlug;
        if (await Shop.exists({ slug: uniqueSlug })) {
            uniqueSlug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
        }

        const cleanSpecialties = Array.isArray(specialties)
            ? specialties.map((s) => String(s).trim()).filter(Boolean).slice(0, 8)
            : String(specialties || '')
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean)
                  .slice(0, 8);

        const shop = await Shop.create({
            name: cleanName,
            slug: uniqueSlug,
            ownerId: req.user._id,
            categoryId: category._id,
            origin: cleanOrigin,
            description: cleanDesc,
            specialties: cleanSpecialties.length ? cleanSpecialties : [category.name],
            banner: sanitizeImageUrl(banner, category.image),
            whatsappNumber: waCheck.e164,
            contactEmail: String(contactEmail || req.user.email).trim().toLowerCase(),
            address: String(address || '').trim(),
            status: SHOP_STATUS.PENDING_REVIEW,
            rating: 5.0,
            salesCount: 0
        });

        // Keep seller's user whatsapp synced if they updated it while creating the shop
        if (req.user.whatsappNumber !== waCheck.e164) {
            req.user.whatsappNumber = waCheck.e164;
            await req.user.save();
        }

        await shop.populate('categoryId', 'name slug label');

        await recordAudit({
            actor: req.user,
            action: 'SHOP_CREATED',
            targetType: 'Shop',
            targetId: shop._id,
            targetLabel: shop.name,
            details: `Created shop "${shop.name}" with WhatsApp notifications set to ${waCheck.e164}`,
            ipAddress: req.ip
        });

        return res.status(201).json({
            message: `Your shop "${shop.name}" is now live! You can now publish products and receive WhatsApp order notifications.`,
            shop: formatShop(shop, 0)
        });
    })
);

router.patch(
    '/me',
    authenticate,
    requireRole(USER_ROLES.SELLER),
    asyncHandler(async (req, res) => {
        const shop = await Shop.findOne({ ownerId: req.user._id });
        if (!shop) {
            throw new HttpError(404, 'You have not created a shop yet.');
        }

        const {
            name,
            categoryId,
            origin,
            description,
            specialties,
            banner,
            whatsappNumber,
            contactEmail,
            address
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
            const cat = await Category.findOne({ _id: categoryId, type: CATEGORY_TYPES.SHOP, isActive: true });
            if (!cat) throw new HttpError(400, 'Selected shop category not found.');
            shop.categoryId = cat._id;
        }

        if (origin !== undefined && String(origin).trim()) {
            shop.origin = String(origin).trim();
        }
        if (description !== undefined) {
            const d = String(description).trim();
            if (d.length < 10) throw new HttpError(400, 'Description must be at least 10 characters.');
            shop.description = d;
        }
        if (specialties !== undefined) {
            const arr = Array.isArray(specialties)
                ? specialties.map((s) => String(s).trim()).filter(Boolean).slice(0, 8)
                : String(specialties)
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean)
                      .slice(0, 8);
            shop.specialties = arr;
        }
        if (banner !== undefined) {
            shop.banner = sanitizeImageUrl(banner, shop.banner);
        }
        if (whatsappNumber !== undefined) {
            const waCheck = normalizeWhatsAppNumber(whatsappNumber);
            if (!waCheck.valid) throw new HttpError(400, waCheck.message);
            shop.whatsappNumber = waCheck.e164;
            req.user.whatsappNumber = waCheck.e164;
            await req.user.save();
        }
        if (contactEmail !== undefined) {
            shop.contactEmail = String(contactEmail).trim().toLowerCase();
        }
        if (address !== undefined) {
            shop.address = String(address).trim();
        }

        await shop.save();
        await shop.populate('categoryId', 'name slug label');

        const productCount = await Product.countDocuments({ shopId: shop._id });
        return res.json({
            message: 'Shop details updated successfully.',
            shop: formatShop(shop, productCount)
        });
    })
);

router.get(
    '/:slug',
    optionalAuth,
    asyncHandler(async (req, res) => {
        const shop = await Shop.findOne({ slug: req.params.slug.toLowerCase() })
            .populate('categoryId', 'name slug label')
            .populate('ownerId', 'name');

        if (!shop) throw new HttpError(404, 'Shop not found.');
        const isAdmin = req.user && req.user.role === USER_ROLES.ADMIN;
        const isOwner = req.user && String(req.user._id) === String(shop.ownerId._id || shop.ownerId);
        if (shop.status === SHOP_STATUS.SUSPENDED && !isAdmin && !isOwner) {
            throw new HttpError(404, 'Shop is currently unavailable.');
        }

        const products = await Product.find({
            shopId: shop._id,
            status: PRODUCT_STATUS.APPROVED
        })
            .populate('categoryId', 'name slug label')
            .sort({ createdAt: -1 });

        return res.json({
            shop: formatShop(shop, products.length),
            products: products.map((p) => ({
                ...p.toJSON(),
                categoryId: p.categoryId ? p.categoryId.id || String(p.categoryId._id) : '',
                categoryName: p.categoryId ? p.categoryId.name : '',
                categorySlug: p.categoryId ? p.categoryId.slug : '',
                shopName: shop.name,
                shopSlug: shop.slug
            }))
        });
    })
);

router.patch(
    '/:id/status',
    authenticate,
    requireRole(USER_ROLES.ADMIN),
    asyncHandler(async (req, res) => {
        if (!isValidObjectId(req.params.id)) {
            throw new HttpError(400, 'Invalid shop ID.');
        }
        const { status } = req.body || {};
        if (!Object.values(SHOP_STATUS).includes(status)) {
            throw new HttpError(400, `Status must be one of: ${Object.values(SHOP_STATUS).join(', ')}`);
        }

        const shop = await Shop.findById(req.params.id).populate('categoryId', 'name slug label');
        if (!shop) throw new HttpError(404, 'Shop not found.');

        shop.status = status;
        await shop.save();

        await recordAudit({
            actor: req.user,
            action: `SHOP_${status}`,
            targetType: 'Shop',
            targetId: shop._id,
            targetLabel: shop.name,
            details: `Admin set shop status to ${status}`,
            ipAddress: req.ip
        });

        return res.json({
            message: `${shop.name} updated to ${status}.`,
            shop: formatShop(shop)
        });
    })
);

module.exports = router;
