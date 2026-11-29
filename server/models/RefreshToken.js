const mongoose = require('mongoose');

const refreshTokenSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true
        },
        tokenHash: {
            type: String,
            required: true,
            unique: true,
            index: true
        },
        userAgent: {
            type: String,
            default: ''
        },
        ipAddress: {
            type: String,
            default: ''
        },
        expiresAt: {
            type: Date,
            required: true,
            index: { expireAfterSeconds: 0 }
        },
        revokedAt: {
            type: Date,
            default: null
        }
    },
    { timestamps: true }
);

const RefreshToken = mongoose.model('RefreshToken', refreshTokenSchema);

module.exports = { RefreshToken };
