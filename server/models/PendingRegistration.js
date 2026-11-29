const mongoose = require('mongoose');
const { USER_ROLES } = require('./User');

const pendingRegistrationSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            index: true
        },
        passwordHash: { type: String, required: true },
        role: {
            type: String,
            enum: [USER_ROLES.BUYER, USER_ROLES.SELLER],
            required: true
        },
        phone: { type: String, trim: true, default: '' },
        shippingAddress: { type: String, trim: true, default: '' },
        codeHash: { type: String, required: true },
        attempts: { type: Number, default: 0 },
        resendCount: { type: Number, default: 0 },
        lastSentAt: { type: Date, default: () => new Date() },
        expiresAt: {
            type: Date,
            required: true,
            index: { expireAfterSeconds: 0 }
        }
    },
    { timestamps: true }
);

const PendingRegistration = mongoose.model('PendingRegistration', pendingRegistrationSchema);

module.exports = { PendingRegistration };
