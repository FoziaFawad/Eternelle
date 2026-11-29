const mongoose = require('mongoose');
const { ORDER_STATUS } = require('./Order');

const orderLineItemSchema = new mongoose.Schema(
    {
        productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
        title: { type: String, required: true },
        price: { type: Number, required: true },
        qty: { type: Number, required: true, min: 1 },
        metal: { type: String, default: '' },
        carat: { type: String, default: '' },
        hallmark: { type: String, default: '' },
        image: { type: String, default: '' }
    },
    { _id: false }
);

const whatsappDeliverySchema = new mongoose.Schema(
    {
        status: {
            type: String,
            enum: ['SENT', 'READY_LINK', 'FAILED', 'PENDING'],
            default: 'PENDING'
        },
        provider: { type: String, default: 'WHATSAPP_LINK' },
        recipientNumber: { type: String, default: '' },
        messageText: { type: String, default: '' },
        waLink: { type: String, default: '' },
        providerMessageId: { type: String, default: '' },
        sentAt: { type: Date, default: null },
        error: { type: String, default: '' }
    },
    { _id: false }
);

const shopOrderSchema = new mongoose.Schema(
    {
        subOrderNumber: {
            type: String,
            required: true,
            unique: true,
            index: true
        },
        orderId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Order',
            required: true,
            index: true
        },
        orderNumber: { type: String, required: true, index: true },
        shopId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Shop',
            required: true,
            index: true
        },
        shopName: { type: String, required: true },
        shopSlug: { type: String, required: true },
        sellerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true
        },
        buyerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true
        },
        buyerName: { type: String, required: true },
        buyerEmail: { type: String, required: true },
        buyerPhone: { type: String, required: true },
        shippingAddress: { type: String, required: true },
        notes: { type: String, default: '' },
        items: {
            type: [orderLineItemSchema],
            required: true
        },
        grossAmount: { type: Number, required: true, min: 0 },
        commissionRate: { type: Number, required: true, min: 0 },
        commissionFee: { type: Number, required: true, min: 0 },
        netPayout: { type: Number, required: true, min: 0 },
        status: {
            type: String,
            enum: Object.values(ORDER_STATUS),
            default: ORDER_STATUS.PROCESSING,
            index: true
        },
        whatsappNotification: {
            type: whatsappDeliverySchema,
            default: () => ({})
        }
    },
    { timestamps: true }
);

shopOrderSchema.set('toJSON', {
    transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
    }
});

const ShopOrder = mongoose.model('ShopOrder', shopOrderSchema);

module.exports = { ShopOrder };
