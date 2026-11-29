const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
    {
        recipientId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true
        },
        shopId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Shop',
            default: null
        },
        orderId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Order',
            default: null
        },
        shopOrderId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'ShopOrder',
            default: null
        },
        channel: {
            type: String,
            enum: ['EMAIL', 'IN_APP'],
            default: 'EMAIL'
        },
        type: {
            type: String,
            enum: ['NEW_ORDER', 'ORDER_CONFIRMATION', 'EMAIL_VERIFICATION', 'ORDER_STATUS', 'TEST_EMAIL', 'SHOP_VERIFICATION'],
            default: 'NEW_ORDER'
        },
        title: { type: String, required: true },
        message: { type: String, required: true },
        recipientEmail: { type: String, default: '' },
        deliveryStatus: {
            type: String,
            enum: ['SENT', 'FAILED', 'PENDING'],
            default: 'PENDING'
        },
        provider: { type: String, default: 'SMTP' },
        messageId: { type: String, default: '' },
        previewUrl: { type: String, default: '' },
        error: { type: String, default: '' },
        read: { type: Boolean, default: false, index: true }
    },
    { timestamps: true }
);

notificationSchema.set('toJSON', {
    transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
    }
});

const Notification = mongoose.model('Notification', notificationSchema);

module.exports = { Notification };
