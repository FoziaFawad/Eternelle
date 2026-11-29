const express = require('express');
const { Product, PRODUCT_STATUS } = require('../models/Product');
const { Shop, SHOP_STATUS } = require('../models/Shop');
const { Category, CATEGORY_TYPES } = require('../models/Category');
const { Cart } = require('../models/Cart');
const { USER_ROLES } = require('../models/User');
const { authenticate, optionalAuth, requireRole } = require('../middleware/auth');
const { asyncHandler, HttpError } = require('../middleware/security');
const { slugify, isValidObjectId, sanitizeImageUrl } = require('../middleware/validate');
const { recordAudit } = require('../services/auditService');

const router = express.Router();

function formatProduct(doc) {
    const json = doc.toJSON ? doc.toJSON() : { ...doc };
    const shop = doc.shopId && typeof doc.shopId === 'object' ? doc.shopId : null;
    const cat = doc.categoryId && typeof doc.categoryId === 'object' ? doc.categoryId : null;

    return {
        ...json,
        shopId: shop ? shop.id || String(shop._id) : String(json.shopId || ''),
        shopName: shop ? shop.name : '',
        shopSlug: shop ? shop.slug : '',
        shopOrigin: shop ? shop.origin : '',
        shopStatus: shop ? shop.status : '',
        categoryId: cat ? cat.id || String(cat._id) : String(json.categoryId || ''),
        categoryName: cat ? cat.name : '',
        categorySlug: cat ? cat.slug : '',
        categoryLabel: cat ? cat.label || cat.name : ''
    };
}

router.get(
    '/',
    optionalAuth,
    asyncHandler(async (req, res) => {
        const { category, metal, shopSlug, search, sort, includeAll } = req.query;
        const isAdmin = req.user && req.user.role === USER_ROLES.ADMIN;

        const filter = {};
        if (!(isAdmin && includeAll === 'true')) {
            filter.status = PRODUCT_STATUS.APPROVED;
            const visibleShops = await Shop.find({ status: { $ne: SHOP_STATUS.SUSPENDED } }).distinct('_id');
            filter.shopId = { $in: visibleShops };
        }

        if (shopSlug && String(shopSlug).trim()) {
            const shop = await Shop.findOne({ slug: String(shopSlug).trim().toLowerCase() });
            if (!shop) return res.json({ products: [] });
            if (!isAdmin && shop.status === SHOP_STATUS.SUSPENDED) return res.json({ products: [] });
            filter.shopId = shop._id;
        }

        if (category && category !== 'All' && category !== 'all') {
            if (isValidObjectId(category)) {
                filter.categoryId = category;
            } else {
                const catDoc = await Category.findOne({
                    type: CATEGORY_TYPES.PRODUCT,
                    $or: [{ slug: String(category).toLowerCase() }, { name: category }]
                });
                if (catDoc) filter.categoryId = catDoc._id;
                else return res.json({ products: [] });
            }
        }

        if (metal && metal !== 'All Metals' && metal !== 'all') {
            filter.metal = metal;
        }

        if (search && String(search).trim()) {
            const q = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const matchingShops = await Shop.find({ name: new RegExp(q, 'i') }).distinct('_id');
            filter.$or = [
                { title: new RegExp(q, 'i') },
                { description: new RegExp(q, 'i') },
                { metal: new RegExp(q, 'i') },
                { hallmark: new RegExp(q, 'i') },
                { carat: new RegExp(q, 'i') },
                { shopId: { $in: matchingShops } }
            ];
        }

        let sortObj = { featured: -1, createdAt: -1 };
        if (sort === 'price-asc') sortObj = { price: 1 };
        else if (sort === 'price-desc') sortObj = { price: -1 };
        else if (sort === 'newest') sortObj = { createdAt: -1 };

        const products = await Product.find(filter)
            .populate('shopId', 'name slug origin status')
            .populate('categoryId', 'name slug label')
            .sort(sortObj);

        return res.json({ products: products.map(formatProduct) });
    })
);

router.get(
    '/mine',
    authenticate,
    requireRole(USER_ROLES.SELLER),
    asyncHandler(async (req, res) => {
        const shop = await Shop.findOne({ ownerId: req.user._id });
        if (!shop) {
            return res.json({ products: [] });
        }

        const products = await Product.find({ shopId: shop._id })
            .populate('shopId', 'name slug origin status')
            .populate('categoryId', 'name slug label')
            .sort({ createdAt: -1 });

        return res.json({ products: products.map(formatProduct) });
    })
);

router.get(
    '/:id',
    asyncHandler(async (req, res) => {
        const query = isValidObjectId(req.params.id)
            ? { _id: req.params.id }
            : { slug: req.params.id.toLowerCase() };

        const product = await Product.findOne(query)
            .populate('shopId', 'name slug origin status rating')
            .populate('categoryId', 'name slug label');

        if (!product) throw new HttpError(404, 'Product not found.');
        return res.json({ product: formatProduct(product) });
    })
);

router.post(
    '/',
    authenticate,
    requireRole(USER_ROLES.SELLER),
    asyncHandler(async (req, res) => {
        const shop = await Shop.findOne({ ownerId: req.user._id });
        if (!shop) {
            throw new HttpError(400, 'Please create your shop profile first before publishing products.');
        }
        if (shop.status === SHOP_STATUS.SUSPENDED) {
            throw new HttpError(403, 'Your shop is suspended and cannot publish new items.');
        }

        const {
            title,
            categoryId,
            price,
            metal,
            carat,
            hallmark,
            image,
            description,
            stock,
            featured
        } = req.body || {};

        const cleanTitle = String(title || '').trim();
        const numPrice = Number(price);
        const numStock = stock !== undefined ? Number(stock) : 1;

        if (cleanTitle.length < 2) throw new HttpError(400, 'Product title must be at least 2 characters.');
        if (!Number.isFinite(numPrice) || numPrice < 1) throw new HttpError(400, 'Price must be at least $1.');
        if (!Number.isInteger(numStock) || numStock < 0) throw new HttpError(400, 'Stock must be a whole number >= 0.');
        if (!isValidObjectId(categoryId)) throw new HttpError(400, 'Please select a valid product category.');

        const category = await Category.findOne({
            _id: categoryId,
            type: CATEGORY_TYPES.PRODUCT,
            isActive: true
        });
        if (!category) throw new HttpError(400, 'Selected product category not found.');

        const cleanMetal = String(metal || '').trim();
        const cleanCarat = String(carat || '').trim();
        const cleanDesc = String(description || '').trim();

        if (!cleanMetal) throw new HttpError(400, 'Metal specification is required.');
        if (!cleanCarat) throw new HttpError(400, 'Carat / weight is required.');
        if (cleanDesc.length < 5) throw new HttpError(400, 'Product description is required.');

        const baseSlug = slugify(cleanTitle);
        const uniqueSlug = `${baseSlug}-${Date.now().toString(36).slice(-5)}`;
        const cleanHallmark =
            String(hallmark || '').trim() || `GIA-${Math.floor(1000000 + Math.random() * 9000000)}`;

        const product = await Product.create({
            title: cleanTitle,
            slug: uniqueSlug,
            shopId: shop._id,
            sellerId: req.user._id,
            categoryId: category._id,
            price: numPrice,
            metal: cleanMetal,
            carat: cleanCarat,
            hallmark: cleanHallmark,
            image: sanitizeImageUrl(image, category.image),
            description: cleanDesc,
            stock: numStock,
            featured: Boolean(featured),
            status: PRODUCT_STATUS.APPROVED
        });

        await product.populate('shopId', 'name slug origin status');
        await product.populate('categoryId', 'name slug label');

        await recordAudit({
            actor: req.user,
            action: 'PRODUCT_CREATED',
            targetType: 'Product',
            targetId: product._id,
            targetLabel: product.title,
            details: `Published under shop "${shop.name}" at $${product.price}`,
            ipAddress: req.ip
        });

        return res.status(201).json({
            message: `"${product.title}" published to ${shop.name}!`,
            product: formatProduct(product)
        });
    })
);

router.patch(
    '/:id',
    authenticate,
    requireRole(USER_ROLES.SELLER, USER_ROLES.ADMIN),
    asyncHandler(async (req, res) => {
        if (!isValidObjectId(req.params.id)) {
            throw new HttpError(400, 'Invalid product ID.');
        }

        const product = await Product.findById(req.params.id);
        if (!product) throw new HttpError(404, 'Product not found.');

        const isAdmin = req.user.role === USER_ROLES.ADMIN;
        if (!isAdmin && String(product.sellerId) !== String(req.user._id)) {
            throw new HttpError(403, 'You can only modify products belonging to your own shop.');
        }

        const {
            title,
            categoryId,
            shopId,
            price,
            metal,
            carat,
            hallmark,
            image,
            description,
            stock,
            featured,
            status
        } = req.body || {};

        if (title !== undefined && String(title).trim().length >= 2) {
            product.title = String(title).trim();
        }
        if (categoryId !== undefined) {
            if (!isValidObjectId(categoryId)) throw new HttpError(400, 'Invalid category ID.');
            const cat = await Category.findOne({ _id: categoryId, type: CATEGORY_TYPES.PRODUCT });
            if (!cat) throw new HttpError(400, 'Category not found.');
            product.categoryId = cat._id;
        }
        if (shopId !== undefined && isAdmin) {
            if (!isValidObjectId(shopId)) throw new HttpError(400, 'Invalid shop ID.');
            const targetShop = await Shop.findById(shopId);
            if (!targetShop) throw new HttpError(404, 'Target shop not found.');
            product.shopId = targetShop._id;
            product.sellerId = targetShop.ownerId;
        }
        if (price !== undefined) {
            const p = Number(price);
            if (!Number.isFinite(p) || p < 1) throw new HttpError(400, 'Price must be at least $1.');
            product.price = p;
        }
        if (metal !== undefined && String(metal).trim()) product.metal = String(metal).trim();
        if (carat !== undefined && String(carat).trim()) product.carat = String(carat).trim();
        if (hallmark !== undefined && String(hallmark).trim()) product.hallmark = String(hallmark).trim();
        if (image !== undefined) product.image = sanitizeImageUrl(image, product.image);
        if (description !== undefined && String(description).trim().length >= 5) {
            product.description = String(description).trim();
        }
        if (stock !== undefined) {
            const s = Number(stock);
            if (!Number.isInteger(s) || s < 0) throw new HttpError(400, 'Stock must be a whole number >= 0.');
            product.stock = s;
        }
        if (typeof featured === 'boolean') product.featured = featured;
        if (status !== undefined && isAdmin && Object.values(PRODUCT_STATUS).includes(status)) {
            product.status = status;
        }

        await product.save();
        await product.populate('shopId', 'name slug origin status');
        await product.populate('categoryId', 'name slug label');

        if (isAdmin) {
            await recordAudit({
                actor: req.user,
                action: 'ADMIN_PRODUCT_UPDATED',
                targetType: 'Product',
                targetId: product._id,
                targetLabel: product.title,
                details: `Status: ${product.status}, Price: $${product.price}, Stock: ${product.stock}`,
                ipAddress: req.ip
            });
        }

        return res.json({
            message: 'Product updated.',
            product: formatProduct(product)
        });
    })
);

router.delete(
    '/:id',
    authenticate,
    requireRole(USER_ROLES.SELLER, USER_ROLES.ADMIN),
    asyncHandler(async (req, res) => {
        if (!isValidObjectId(req.params.id)) {
            throw new HttpError(400, 'Invalid product ID.');
        }

        const product = await Product.findById(req.params.id);
        if (!product) throw new HttpError(404, 'Product not found.');

        const isAdmin = req.user.role === USER_ROLES.ADMIN;
        if (!isAdmin && String(product.sellerId) !== String(req.user._id)) {
            throw new HttpError(403, 'You can only delete products belonging to your own shop.');
        }

        await product.deleteOne();
        await Cart.updateMany({}, { $pull: { items: { productId: product._id } } });

        await recordAudit({
            actor: req.user,
            action: 'PRODUCT_DELETED',
            targetType: 'Product',
            targetId: product._id,
            targetLabel: product.title,
            ipAddress: req.ip
        });

        return res.json({ message: `"${product.title}" removed from inventory.` });
    })
);

module.exports = router;
