const mongoose = require('mongoose');

const ORDER_STATUS = Object.freeze({
    PROCESSING: 'Processing',
    CONFIRMED: 'Confirmed',
    SHIPPED: 'Shipped',
    DELIVERED: 'Delivered',
    CANCELLED: 'Cancelled'
});

const ESCROW_STATUS = Object.freeze({
    HELD: 'HELD',
    RELEASED: 'RELEASED',
    REFUNDED: 'REFUNDED'
});

const buyerWhatsappSchema = new mongoose.Schema(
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

const orderSchema = new mongoose.Schema(
    {
        orderNumber: {
            type: String,
            required: true,
            unique: true,
            index: true
        },
        buyerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true
        },
        buyerName: { type: String, required: true, trim: true },
        buyerEmail: { type: String, required: true, trim: true, lowercase: true },
        buyerPhone: { type: String, required: true, trim: true },
        shippingAddress: { type: String, required: true, trim: true },
        notes: { type: String, trim: true, default: '' },
        paymentMethod: {
            type: String,
            enum: ['ESCROW_CARD', 'BANK_WIRE', 'CASH_ON_DELIVERY'],
            default: 'ESCROW_CARD'
        },
        subtotal: { type: Number, required: true, min: 0 },
        commissionTotal: { type: Number, required: true, min: 0 },
        total: { type: Number, required: true, min: 0 },
        escrowStatus: {
            type: String,
            enum: Object.values(ESCROW_STATUS),
            default: ESCROW_STATUS.HELD
        },
        status: {
            type: String,
            enum: Object.values(ORDER_STATUS),
            default: ORDER_STATUS.PROCESSING,
            index: true
        },
        buyerWhatsappNotification: {
            type: buyerWhatsappSchema,
            default: () => ({})
        }
    },
    { timestamps: true }
);

orderSchema.set('toJSON', {
    transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
    }
});

const Order = mongoose.model('Order', orderSchema);

module.exports = { Order, ORDER_STATUS, ESCROW_STATUS };
