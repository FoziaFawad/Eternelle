const express = require('express');
const { Category, CATEGORY_TYPES } = require('../models/Category');
const { Product, PRODUCT_STATUS } = require('../models/Product');
const { Shop, SHOP_STATUS } = require('../models/Shop');
const { PlatformSetting } = require('../models/PlatformSetting');
const { authenticate, requireRole, optionalAuth } = require('../middleware/auth');
const { USER_ROLES } = require('../models/User');
const { asyncHandler, HttpError } = require('../middleware/security');
const { slugify, isValidObjectId, sanitizeImageUrl } = require('../middleware/validate');
const { recordAudit } = require('../services/auditService');

const router = express.Router();

router.get(
    '/',
    optionalAuth,
    asyncHandler(async (req, res) => {
        const { type, includeInactive } = req.query;
        const filter = {};

        if (type && Object.values(CATEGORY_TYPES).includes(String(type).toUpperCase())) {
            filter.type = String(type).toUpperCase();
        }

        const isAdmin = req.user && req.user.role === USER_ROLES.ADMIN;
        if (!(isAdmin && includeInactive === 'true')) {
            filter.isActive = true;
        }

        const categories = await Category.find(filter).sort({ sortOrder: 1, name: 1 });

        const activeShopIds = await Shop.find({ status: { $ne: SHOP_STATUS.SUSPENDED } }).distinct('_id');

        const [productCounts, shopCounts, settings] = await Promise.all([
            Product.aggregate([
                { $match: { status: PRODUCT_STATUS.APPROVED, shopId: { $in: activeShopIds } } },
                { $group: { _id: '$categoryId', count: { $sum: 1 } } }
            ]),
            Shop.aggregate([
                { $match: { status: { $ne: SHOP_STATUS.SUSPENDED } } },
                { $group: { _id: '$categoryId', count: { $sum: 1 } } }
            ]),
            PlatformSetting.getGlobal()
        ]);

        const prodCountMap = new Map(productCounts.map((c) => [String(c._id), c.count]));
        const shopCountMap = new Map(shopCounts.map((c) => [String(c._id), c.count]));

        const enriched = categories.map((cat) => {
            const json = cat.toJSON();
            json.itemCount =
                cat.type === CATEGORY_TYPES.PRODUCT
                    ? prodCountMap.get(json.id) || 0
                    : shopCountMap.get(json.id) || 0;
            return json;
        });

        return res.json({
            categories: enriched,
            productCategories: enriched.filter((c) => c.type === CATEGORY_TYPES.PRODUCT),
            shopCategories: enriched.filter((c) => c.type === CATEGORY_TYPES.SHOP),
            supportedMetals: settings.supportedMetals
        });
    })
);

router.post(
    '/',
    authenticate,
    requireRole(USER_ROLES.ADMIN),
    asyncHandler(async (req, res) => {
        const { name, type, label, subtitle, image, sortOrder } = req.body || {};
        const cleanName = String(name || '').trim();
        const cleanType = String(type || CATEGORY_TYPES.PRODUCT).trim().toUpperCase();

        if (!cleanName || cleanName.length < 2) {
            throw new HttpError(400, 'Category name must be at least 2 characters.');
        }
        if (!Object.values(CATEGORY_TYPES).includes(cleanType)) {
            throw new HttpError(400, 'Category type must be PRODUCT or SHOP.');
        }

        const slug = slugify(cleanName);
        const category = await Category.create({
            name: cleanName,
            slug,
            type: cleanType,
            label: String(label || cleanName).trim(),
            subtitle: String(subtitle || '').trim(),
            image: sanitizeImageUrl(
                image,
                'https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=900&q=85'
            ),
            sortOrder: Number.isFinite(Number(sortOrder)) ? Number(sortOrder) : 10,
            isActive: true
        });

        await recordAudit({
            actor: req.user,
            action: 'CATEGORY_CREATED',
            targetType: 'Category',
            targetId: category._id,
            targetLabel: `${category.name} (${category.type})`,
            ipAddress: req.ip
        });

        return res.status(201).json({ category: category.toJSON() });
    })
);

router.patch(
    '/:id',
    authenticate,
    requireRole(USER_ROLES.ADMIN),
    asyncHandler(async (req, res) => {
        if (!isValidObjectId(req.params.id)) {
            throw new HttpError(400, 'Invalid category ID.');
        }
        const category = await Category.findById(req.params.id);
        if (!category) throw new HttpError(404, 'Category not found.');

        const { name, label, subtitle, image, sortOrder, isActive } = req.body || {};
        if (name !== undefined && String(name).trim().length >= 2) {
            category.name = String(name).trim();
            category.slug = slugify(category.name);
        }
        if (label !== undefined) category.label = String(label).trim();
        if (subtitle !== undefined) category.subtitle = String(subtitle).trim();
        if (image !== undefined) category.image = sanitizeImageUrl(image, category.image);
        if (sortOrder !== undefined && Number.isFinite(Number(sortOrder))) {
            category.sortOrder = Number(sortOrder);
        }
        if (typeof isActive === 'boolean') category.isActive = isActive;

        await category.save();
        return res.json({ category: category.toJSON() });
    })
);

router.delete(
    '/:id',
    authenticate,
    requireRole(USER_ROLES.ADMIN),
    asyncHandler(async (req, res) => {
        if (!isValidObjectId(req.params.id)) {
            throw new HttpError(400, 'Invalid category ID.');
        }
        const category = await Category.findById(req.params.id);
        if (!category) throw new HttpError(404, 'Category not found.');

        const inUse =
            category.type === CATEGORY_TYPES.PRODUCT
                ? await Product.exists({ categoryId: category._id })
                : await Shop.exists({ categoryId: category._id });

        if (inUse) {
            category.isActive = false;
            await category.save();
            return res.json({
                message: 'Category has linked items, so it was archived (deactivated) instead of hard-deleted.',
                category: category.toJSON()
            });
        }

        await category.deleteOne();
        return res.json({ message: 'Category removed from database.' });
    })
);

module.exports = router;
