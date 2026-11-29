const express = require('express');
const crypto = require('crypto');
const { Order, ORDER_STATUS, ESCROW_STATUS } = require('../models/Order');
const { ShopOrder } = require('../models/ShopOrder');
const { Cart } = require('../models/Cart');
const { Product, PRODUCT_STATUS } = require('../models/Product');
const { Shop, SHOP_STATUS } = require('../models/Shop');
const { User, USER_ROLES } = require('../models/User');
const { PlatformSetting } = require('../models/PlatformSetting');
const { authenticate, requireRole } = require('../middleware/auth');
const { asyncHandler, HttpError } = require('../middleware/security');
const { isValidObjectId, validateEmail } = require('../middleware/validate');
const {
    sendSellerNewOrderEmail,
    sendBuyerOrderConfirmationEmail
} = require('../services/emailService');
const { recordAudit } = require('../services/auditService');

const router = express.Router();

function generateOrderNumber() {
    const year = new Date().getFullYear();
    const rand = crypto.randomInt(10000, 99999);
    return `ORD-${year}-${rand}`;
}

router.post(
    '/',
    authenticate,
    requireRole(USER_ROLES.BUYER),
    asyncHandler(async (req, res) => {
        const {
            buyerName,
            buyerEmail,
            buyerPhone,
            shippingAddress,
            notes,
            paymentMethod = 'ESCROW_CARD'
        } = req.body || {};

        const cleanName = String(buyerName || req.user.name || '').trim();
        const cleanEmail = String(buyerEmail || req.user.email || '').trim().toLowerCase();
        const cleanPhone = String(buyerPhone || req.user.phone || '').trim().slice(0, 40);
        const cleanAddress = String(shippingAddress || req.user.shippingAddress || '').trim();
        const cleanNotes = String(notes || '').trim().slice(0, 500);

        if (cleanName.length < 2) throw new HttpError(400, 'Recipient full name is required.');
        if (!validateEmail(cleanEmail)) throw new HttpError(400, 'A valid email address is required.');
        if (cleanPhone.length < 7) throw new HttpError(400, 'A valid contact phone number is required.');
        if (cleanAddress.length < 8) throw new HttpError(400, 'A complete insured delivery address is required.');

        const cart = await Cart.findOne({ userId: req.user._id });
        if (!cart || !cart.items.length) {
            throw new HttpError(400, 'Your shopping bag is empty.');
        }

        const settings = await PlatformSetting.getGlobal();
        const commissionRate = settings.commissionRate;

        const productIds = cart.items.map((i) => i.productId);
        const products = await Product.find({
            _id: { $in: productIds },
            status: PRODUCT_STATUS.APPROVED
        }).populate('shopId');

        const prodMap = new Map(products.map((p) => [String(p._id), p]));

        // Validate every item & group by shop
        const shopGroups = new Map();
        const stockReservations = [];

        for (const cartItem of cart.items) {
            const product = prodMap.get(String(cartItem.productId));
            if (!product) {
                throw new HttpError(400, 'One or more items in your bag are no longer available.');
            }
            const shop = product.shopId;
            if (!shop || shop.status === SHOP_STATUS.SUSPENDED) {
                throw new HttpError(400, `Shop for "${product.title}" is currently unavailable.`);
            }
            if (product.stock < cartItem.qty) {
                throw new HttpError(
                    400,
                    `Insufficient stock for "${product.title}" (available: ${product.stock}).`
                );
            }

            stockReservations.push({ productId: product._id, qty: cartItem.qty, title: product.title });

            const shopKey = String(shop._id);
            if (!shopGroups.has(shopKey)) {
                shopGroups.set(shopKey, { shop, items: [] });
            }
            shopGroups.get(shopKey).items.push({
                productId: product._id,
                title: product.title,
                price: product.price,
                qty: cartItem.qty,
                metal: product.metal,
                carat: product.carat,
                hallmark: product.hallmark,
                image: product.image
            });
        }

        // Atomically decrement stock (rollback on contention)
        const decremented = [];
        try {
            for (const r of stockReservations) {
                const upd = await Product.updateOne(
                    { _id: r.productId, stock: { $gte: r.qty } },
                    { $inc: { stock: -r.qty } }
                );
                if (upd.modifiedCount !== 1) {
                    throw new HttpError(409, `"${r.title}" just went out of stock. Please adjust your bag.`);
                }
                decremented.push(r);
            }
        } catch (err) {
            for (const d of decremented) {
                await Product.updateOne({ _id: d.productId }, { $inc: { stock: d.qty } });
            }
            throw err;
        }

        let orderSubtotal = 0;
        let orderCommissionTotal = 0;
        const preparedShopOrders = [];

        for (const { shop, items } of shopGroups.values()) {
            const grossAmount = items.reduce((sum, i) => sum + i.price * i.qty, 0);
            const commissionFee = Math.round(grossAmount * (commissionRate / 100) * 100) / 100;
            const netPayout = Math.round((grossAmount - commissionFee) * 100) / 100;
            orderSubtotal += grossAmount;
            orderCommissionTotal += commissionFee;
            preparedShopOrders.push({ shop, items, grossAmount, commissionFee, netPayout });
        }

        const orderNumber = generateOrderNumber();
        const validPayment = ['ESCROW_CARD', 'BANK_WIRE', 'CASH_ON_DELIVERY'].includes(paymentMethod)
            ? paymentMethod
            : 'ESCROW_CARD';

        const order = await Order.create({
            orderNumber,
            buyerId: req.user._id,
            buyerName: cleanName,
            buyerEmail: cleanEmail,
            buyerPhone: cleanPhone,
            shippingAddress: cleanAddress,
            notes: cleanNotes,
            paymentMethod: validPayment,
            subtotal: orderSubtotal,
            commissionTotal: Math.round(orderCommissionTotal * 100) / 100,
            total: orderSubtotal,
            escrowStatus: ESCROW_STATUS.HELD,
            status: ORDER_STATUS.PROCESSING
        });

        const createdShopOrderDocs = [];
        let subIndex = 1;

        for (const group of preparedShopOrders) {
            const subOrderNumber = `SUB-${orderNumber.replace('ORD-', '')}-${subIndex++}`;
            const sellerUser = await User.findById(group.shop.ownerId);
            const sellerEmail = group.shop.contactEmail || (sellerUser ? sellerUser.email : '');

            const shopOrder = await ShopOrder.create({
                subOrderNumber,
                orderId: order._id,
                orderNumber: order.orderNumber,
                shopId: group.shop._id,
                shopName: group.shop.name,
                shopSlug: group.shop.slug,
                sellerId: group.shop.ownerId,
                buyerId: req.user._id,
                buyerName: cleanName,
                buyerEmail: cleanEmail,
                buyerPhone: cleanPhone,
                shippingAddress: cleanAddress,
                notes: cleanNotes,
                items: group.items,
                grossAmount: group.grossAmount,
                commissionRate,
                commissionFee: group.commissionFee,
                netPayout: group.netPayout,
                status: ORDER_STATUS.PROCESSING
            });

            await Shop.updateOne(
                { _id: group.shop._id },
                { $inc: { salesCount: group.items.reduce((s, i) => s + i.qty, 0) } }
            );

            createdShopOrderDocs.push({
                doc: shopOrder,
                sellerEmail,
                sellerName: sellerUser ? sellerUser.name : group.shop.name
            });
        }

        // Dispatch Buyer confirmation email first, then Seller email(s) sequentially
        // (avoids simultaneous dual SMTP logins to Gmail which can trigger spam filters)
        const shopOrderSnapshots = createdShopOrderDocs.map((entry) => entry.doc.toJSON());

        const buyerEmailResult = await sendBuyerOrderConfirmationEmail({
            order,
            shopOrders: shopOrderSnapshots
        });
        const buyerEmailDispatch = buyerEmailResult.dispatch;
        order.buyerEmailNotification = buyerEmailDispatch;

        const sellerEmailResults = [];
        for (const entry of createdShopOrderDocs) {
            const sellerRes = await sendSellerNewOrderEmail({
                shopOrder: entry.doc,
                sellerEmail: entry.sellerEmail,
                sellerName: entry.sellerName
            });
            sellerEmailResults.push(sellerRes);
        }

        await Promise.all([
            order.save(),
            ...createdShopOrderDocs.map((entry, idx) => {
                entry.doc.sellerEmailNotification = sellerEmailResults[idx].dispatch;
                return entry.doc.save();
            })
        ]);

        const createdShopOrders = createdShopOrderDocs.map((entry) => entry.doc.toJSON());

        // Clear buyer's cart & save default phone/address on buyer profile if blank
        cart.items = [];
        await cart.save();

        if (!req.user.phone || !req.user.shippingAddress) {
            if (!req.user.phone) req.user.phone = cleanPhone;
            if (!req.user.shippingAddress) req.user.shippingAddress = cleanAddress;
            await req.user.save();
        }

        await recordAudit({
            actor: req.user,
            action: 'ORDER_PLACED',
            targetType: 'Order',
            targetId: order._id,
            targetLabel: order.orderNumber,
            details: `Placed order ${order.orderNumber} ($${order.total}) across ${createdShopOrders.length} shop(s); confirmation email sent to buyer (${buyerEmailDispatch.status}) and seller(s).`,
            ipAddress: req.ip
        });

        return res.status(201).json({
            message: `Order ${order.orderNumber} confirmed! Confirmation emails have been sent to you and the shop owner.`,
            order: order.toJSON(),
            shopOrders: createdShopOrders
        });
    })
);

router.post(
    '/my/:orderId/resend-email',
    authenticate,
    requireRole(USER_ROLES.BUYER),
    asyncHandler(async (req, res) => {
        if (!isValidObjectId(req.params.orderId)) {
            throw new HttpError(400, 'Invalid order ID.');
        }

        const order = await Order.findOne({ _id: req.params.orderId, buyerId: req.user._id });
        if (!order) throw new HttpError(404, 'Order not found.');

        const shopOrders = await ShopOrder.find({ orderId: order._id });

        const { dispatch } = await sendBuyerOrderConfirmationEmail({
            order,
            shopOrders: shopOrders.map((s) => s.toJSON())
        });

        order.buyerEmailNotification = dispatch;
        await order.save();

        return res.json({
            message:
                dispatch.status === 'SENT'
                    ? `Order confirmation email re-sent to ${dispatch.recipientEmail}.`
                    : `Unable to send confirmation email: ${dispatch.error}`,
            emailNotification: dispatch,
            order: order.toJSON()
        });
    })
);

router.get(
    '/my',
    authenticate,
    requireRole(USER_ROLES.BUYER),
    asyncHandler(async (req, res) => {
        const orders = await Order.find({ buyerId: req.user._id }).sort({ createdAt: -1 });
        const orderIds = orders.map((o) => o._id);
        const subOrders = await ShopOrder.find({ orderId: { $in: orderIds } }).sort({ createdAt: -1 });

        const subMap = new Map();
        for (const sub of subOrders) {
            const key = String(sub.orderId);
            if (!subMap.has(key)) subMap.set(key, []);
            subMap.get(key).push(sub.toJSON());
        }

        return res.json({
            orders: orders.map((o) => ({
                ...o.toJSON(),
                shopOrders: subMap.get(String(o._id)) || []
            }))
        });
    })
);

router.get(
    '/shop',
    authenticate,
    requireRole(USER_ROLES.SELLER),
    asyncHandler(async (req, res) => {
        const shop = await Shop.findOne({ ownerId: req.user._id });
        if (!shop) {
            return res.json({ orders: [] });
        }

        const orders = await ShopOrder.find({ shopId: shop._id }).sort({ createdAt: -1 });
        return res.json({ orders: orders.map((o) => o.toJSON()) });
    })
);

router.patch(
    '/shop/:subOrderId/status',
    authenticate,
    requireRole(USER_ROLES.SELLER, USER_ROLES.ADMIN),
    asyncHandler(async (req, res) => {
        if (!isValidObjectId(req.params.subOrderId)) {
            throw new HttpError(400, 'Invalid sub-order ID.');
        }

        const { status } = req.body || {};
        if (!Object.values(ORDER_STATUS).includes(status)) {
            throw new HttpError(400, `Status must be one of: ${Object.values(ORDER_STATUS).join(', ')}`);
        }

        const shopOrder = await ShopOrder.findById(req.params.subOrderId);
        if (!shopOrder) throw new HttpError(404, 'Order not found.');

        if (req.user.role !== USER_ROLES.ADMIN && String(shopOrder.sellerId) !== String(req.user._id)) {
            throw new HttpError(403, 'You can only update orders belonging to your own shop.');
        }

        shopOrder.status = status;
        await shopOrder.save();

        // Sync parent order status based on all sibling shop orders
        const siblings = await ShopOrder.find({ orderId: shopOrder.orderId });
        const statuses = siblings.map((s) => s.status);
        let parentStatus = ORDER_STATUS.PROCESSING;
        let escrowStatus = ESCROW_STATUS.HELD;

        if (statuses.every((s) => s === ORDER_STATUS.DELIVERED)) {
            parentStatus = ORDER_STATUS.DELIVERED;
            escrowStatus = ESCROW_STATUS.RELEASED;
        } else if (statuses.every((s) => s === ORDER_STATUS.CANCELLED)) {
            parentStatus = ORDER_STATUS.CANCELLED;
            escrowStatus = ESCROW_STATUS.REFUNDED;
        } else if (statuses.some((s) => s === ORDER_STATUS.SHIPPED || s === ORDER_STATUS.DELIVERED)) {
            parentStatus = ORDER_STATUS.SHIPPED;
        } else if (statuses.some((s) => s === ORDER_STATUS.CONFIRMED)) {
            parentStatus = ORDER_STATUS.CONFIRMED;
        }

        await Order.updateOne(
            { _id: shopOrder.orderId },
            { $set: { status: parentStatus, escrowStatus } }
        );

        await recordAudit({
            actor: req.user,
            action: 'ORDER_STATUS_UPDATED',
            targetType: 'ShopOrder',
            targetId: shopOrder._id,
            targetLabel: shopOrder.subOrderNumber,
            details: `Order status changed to ${status}`,
            ipAddress: req.ip
        });

        return res.json({
            message: `Order ${shopOrder.subOrderNumber} updated to ${status}.`,
            shopOrder: shopOrder.toJSON()
        });
    })
);

router.post(
    '/shop/:subOrderId/resend-email',
    authenticate,
    requireRole(USER_ROLES.SELLER, USER_ROLES.ADMIN),
    asyncHandler(async (req, res) => {
        if (!isValidObjectId(req.params.subOrderId)) {
            throw new HttpError(400, 'Invalid sub-order ID.');
        }

        const shopOrder = await ShopOrder.findById(req.params.subOrderId);
        if (!shopOrder) throw new HttpError(404, 'Shop order not found.');

        if (req.user.role !== USER_ROLES.ADMIN && String(shopOrder.sellerId) !== String(req.user._id)) {
            throw new HttpError(403, 'Unauthorized.');
        }

        const shop = await Shop.findById(shopOrder.shopId);
        const seller = await User.findById(shopOrder.sellerId);
        const targetEmail = (shop && shop.contactEmail) || (seller && seller.email) || '';

        const { dispatch } = await sendSellerNewOrderEmail({
            shopOrder,
            sellerEmail: targetEmail,
            sellerName: seller ? seller.name : (shop ? shop.name : '')
        });

        shopOrder.sellerEmailNotification = dispatch;
        await shopOrder.save();

        return res.json({
            message:
                dispatch.status === 'SENT'
                    ? `Order alert email re-sent to ${dispatch.recipientEmail}.`
                    : `Unable to send order email: ${dispatch.error}`,
            emailNotification: dispatch,
            shopOrder: shopOrder.toJSON()
        });
    })
);

module.exports = router;
