const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const USER_ROLES = Object.freeze({
    BUYER: 'BUYER',
    SELLER: 'SELLER',
    ADMIN: 'ADMIN'
});

const USER_STATUS = Object.freeze({
    ACTIVE: 'ACTIVE',
    SUSPENDED: 'SUSPENDED',
    BANNED: 'BANNED'
});

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, 'Full name is required'],
            trim: true,
            minlength: [2, 'Name must be at least 2 characters'],
            maxlength: [100, 'Name cannot exceed 100 characters']
        },
        email: {
            type: String,
            required: [true, 'Email address is required'],
            unique: true,
            lowercase: true,
            trim: true,
            index: true
        },
        passwordHash: {
            type: String,
            required: true,
            select: false
        },
        role: {
            type: String,
            enum: Object.values(USER_ROLES),
            default: USER_ROLES.BUYER,
            required: true,
            index: true
        },
        whatsappNumber: {
            type: String,
            trim: true,
            default: ''
        },
        phone: {
            type: String,
            trim: true,
            default: ''
        },
        shippingAddress: {
            type: String,
            trim: true,
            default: ''
        },
        status: {
            type: String,
            enum: Object.values(USER_STATUS),
            default: USER_STATUS.ACTIVE,
            index: true
        },
        banReason: {
            type: String,
            trim: true,
            default: ''
        },
        bannedAt: {
            type: Date,
            default: null
        },
        failedLoginAttempts: {
            type: Number,
            default: 0,
            select: false
        },
        lockUntil: {
            type: Date,
            default: null,
            select: false
        },
        lastLoginAt: {
            type: Date,
            default: null
        }
    },
    { timestamps: true }
);

userSchema.methods.comparePassword = async function comparePassword(plainPassword) {
    return bcrypt.compare(plainPassword, this.passwordHash);
};

userSchema.methods.isLocked = function isLocked() {
    return Boolean(this.lockUntil && this.lockUntil.getTime() > Date.now());
};

userSchema.methods.toSafeJSON = function toSafeJSON() {
    return {
        id: this._id.toString(),
        name: this.name,
        email: this.email,
        role: this.role,
        whatsappNumber: this.whatsappNumber || '',
        phone: this.phone || '',
        shippingAddress: this.shippingAddress || '',
        status: this.status,
        banReason: this.banReason || '',
        bannedAt: this.bannedAt || null,
        lastLoginAt: this.lastLoginAt,
        createdAt: this.createdAt
    };
};

userSchema.statics.hashPassword = async function hashPassword(plainPassword) {
    return bcrypt.hash(plainPassword, 12);
};

const User = mongoose.model('User', userSchema);

module.exports = { User, USER_ROLES, USER_STATUS };
