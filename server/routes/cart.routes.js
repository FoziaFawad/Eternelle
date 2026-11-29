const express = require('express');
const { Cart } = require('../models/Cart');
const { Product, PRODUCT_STATUS } = require('../models/Product');
const { Shop, SHOP_STATUS } = require('../models/Shop');
const { USER_ROLES } = require('../models/User');
const { authenticate, requireRole } = require('../middleware/auth');
const { asyncHandler, HttpError } = require('../middleware/security');
const { isValidObjectId } = require('../middleware/validate');

const router = express.Router();

async function getHydratedCart(userId) {
    let cart = await Cart.findOne({ userId });
    if (!cart) {
        cart = await Cart.create({ userId, items: [] });
    }

    const productIds = cart.items.map((i) => i.productId);
    const products = await Product.find({
        _id: { $in: productIds },
        status: PRODUCT_STATUS.APPROVED
    })
        .populate('shopId', 'name slug status whatsappNumber')
        .populate('categoryId', 'name slug');

    const prodMap = new Map(products.map((p) => [String(p._id), p]));

    const hydratedItems = [];
    let needsSave = false;

    for (const item of cart.items) {
        const prod = prodMap.get(String(item.productId));
        if (!prod || !prod.shopId || prod.shopId.status === SHOP_STATUS.SUSPENDED || prod.stock <= 0) {
            needsSave = true;
            continue;
        }
        const safeQty = Math.min(item.qty, prod.stock);
        if (safeQty !== item.qty) {
            item.qty = safeQty;
            needsSave = true;
        }
        hydratedItems.push({
            productId: prod._id.toString(),
            title: prod.title,
            price: prod.price,
            qty: safeQty,
            stock: prod.stock,
            metal: prod.metal,
            carat: prod.carat,
            hallmark: prod.hallmark,
            image: prod.image,
            shopId: prod.shopId._id.toString(),
            shopName: prod.shopId.name,
            shopSlug: prod.shopId.slug,
            categoryName: prod.categoryId ? prod.categoryId.name : '',
            lineTotal: prod.price * safeQty
        });
    }

    if (needsSave) {
        cart.items = hydratedItems.map((i) => ({ productId: i.productId, qty: i.qty }));
        await cart.save();
    }

    const itemCount = hydratedItems.reduce((sum, i) => sum + i.qty, 0);
    const subtotal = hydratedItems.reduce((sum, i) => sum + i.lineTotal, 0);

    return { items: hydratedItems, itemCount, subtotal };
}

router.get(
    '/',
    authenticate,
    requireRole(USER_ROLES.BUYER),
    asyncHandler(async (req, res) => {
        const cart = await getHydratedCart(req.user._id);
        return res.json(cart);
    })
);

router.post(
    '/items',
    authenticate,
    requireRole(USER_ROLES.BUYER),
    asyncHandler(async (req, res) => {
        const { productId, qty = 1 } = req.body || {};
        if (!isValidObjectId(productId)) {
            throw new HttpError(400, 'Invalid product ID.');
        }

        const addQty = Math.max(1, Math.min(20, parseInt(qty, 10) || 1));
        const product = await Product.findById(productId).populate('shopId', 'name status');

        if (!product || product.status !== PRODUCT_STATUS.APPROVED) {
            throw new HttpError(404, 'Product is no longer available.');
        }
        if (!product.shopId || product.shopId.status === SHOP_STATUS.SUSPENDED) {
            throw new HttpError(400, 'This shop is currently unavailable.');
        }
        if (product.stock <= 0) {
            throw new HttpError(400, 'This piece is currently out of stock.');
        }

        let cart = await Cart.findOne({ userId: req.user._id });
        if (!cart) {
            cart = await Cart.create({ userId: req.user._id, items: [] });
        }

        const existing = cart.items.find((i) => String(i.productId) === String(product._id));
        if (existing) {
            const nextQty = existing.qty + addQty;
            if (nextQty > product.stock) {
                throw new HttpError(400, `Only ${product.stock} piece(s) available in stock.`);
            }
            existing.qty = nextQty;
        } else {
            if (addQty > product.stock) {
                throw new HttpError(400, `Only ${product.stock} piece(s) available in stock.`);
            }
            cart.items.push({ productId: product._id, qty: addQty });
        }

        await cart.save();
        const hydrated = await getHydratedCart(req.user._id);
        return res.json({
            message: `Added "${product.title}" to your shopping bag.`,
            ...hydrated
        });
    })
);

router.patch(
    '/items/:productId',
    authenticate,
    requireRole(USER_ROLES.BUYER),
    asyncHandler(async (req, res) => {
        const { productId } = req.params;
        const { qty } = req.body || {};

        if (!isValidObjectId(productId)) {
            throw new HttpError(400, 'Invalid product ID.');
        }

        const nextQty = parseInt(qty, 10);
        if (!Number.isInteger(nextQty)) {
            throw new HttpError(400, 'Quantity must be a whole number.');
        }

        let cart = await Cart.findOne({ userId: req.user._id });
        if (!cart) {
            cart = await Cart.create({ userId: req.user._id, items: [] });
        }

        if (nextQty <= 0) {
            cart.items = cart.items.filter((i) => String(i.productId) !== productId);
        } else {
            const product = await Product.findById(productId);
            if (!product || product.stock < nextQty) {
                throw new HttpError(400, `Only ${product ? product.stock : 0} piece(s) available.`);
            }
            const item = cart.items.find((i) => String(i.productId) === productId);
            if (item) {
                item.qty = nextQty;
            } else {
                cart.items.push({ productId, qty: nextQty });
            }
        }

        await cart.save();
        const hydrated = await getHydratedCart(req.user._id);
        return res.json(hydrated);
    })
);

router.delete(
    '/',
    authenticate,
    requireRole(USER_ROLES.BUYER),
    asyncHandler(async (req, res) => {
        await Cart.updateOne({ userId: req.user._id }, { $set: { items: [] } });
        return res.json({ items: [], itemCount: 0, subtotal: 0 });
    })
);

module.exports = router;
