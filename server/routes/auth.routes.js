const express = require('express');
const { User, USER_ROLES, USER_STATUS } = require('../models/User');
const { RefreshToken } = require('../models/RefreshToken');
const { Shop } = require('../models/Shop');
const { Notification } = require('../models/Notification');
const { authenticate } = require('../middleware/auth');
const { authLimiter, asyncHandler, HttpError } = require('../middleware/security');
const {
    validateEmail,
    validatePasswordStrength,
    normalizeWhatsAppNumber
} = require('../middleware/validate');
const {
    COOKIE_NAMES,
    hashToken,
    verifyRefreshToken,
    issueAuthSession,
    clearAuthCookies,
    revokeRefreshToken,
    revokeAllUserSessions
} = require('../services/tokenService');
const { recordAudit } = require('../services/auditService');
const { getWhatsAppConfigStatus } = require('../services/whatsappService');

const router = express.Router();

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

async function buildSessionPayload(user) {
    let shop = null;
    if (user.role === USER_ROLES.SELLER) {
        shop = await Shop.findOne({ ownerId: user._id }).populate('categoryId', 'name slug label');
    }
    const unreadNotifications = await Notification.countDocuments({
        recipientId: user._id,
        read: false
    });
    return {
        user: user.toSafeJSON(),
        shop: shop ? shop.toJSON() : null,
        unreadNotifications,
        whatsappGateway: getWhatsAppConfigStatus()
    };
}

router.post(
    '/register',
    authLimiter,
    asyncHandler(async (req, res) => {
        const {
            name,
            email,
            password,
            confirmPassword,
            role,
            whatsappNumber,
            phone,
            shippingAddress
        } = req.body || {};

        const cleanName = String(name || '').trim();
        const cleanEmail = String(email || '').trim().toLowerCase();
        const cleanRole = String(role || USER_ROLES.BUYER).trim().toUpperCase();

        if (cleanName.length < 2 || cleanName.length > 100) {
            throw new HttpError(400, 'Full name must be between 2 and 100 characters.');
        }

        if (!validateEmail(cleanEmail)) {
            throw new HttpError(400, 'Please enter a valid email address.');
        }

        if (![USER_ROLES.BUYER, USER_ROLES.SELLER].includes(cleanRole)) {
            throw new HttpError(400, 'Account type must be either BUYER or SELLER.');
        }

        const passwordCheck = validatePasswordStrength(password);
        if (!passwordCheck.valid) {
            throw new HttpError(400, passwordCheck.message);
        }

        if (confirmPassword !== undefined && password !== confirmPassword) {
            throw new HttpError(400, 'Password and confirmation password do not match.');
        }

        let normalizedWa = '';
        if (cleanRole === USER_ROLES.SELLER) {
            const waCheck = normalizeWhatsAppNumber(whatsappNumber);
            if (!waCheck.valid) {
                throw new HttpError(
                    400,
                    'Sellers must provide a valid WhatsApp number (with country code, e.g. +923001234567) to receive order notifications.'
                );
            }
            normalizedWa = waCheck.e164;
        } else if (whatsappNumber && String(whatsappNumber).trim()) {
            const waCheck = normalizeWhatsAppNumber(whatsappNumber);
            if (!waCheck.valid) {
                throw new HttpError(400, waCheck.message);
            }
            normalizedWa = waCheck.e164;
        }

        const existing = await User.findOne({ email: cleanEmail });
        if (existing) {
            throw new HttpError(409, 'An account with this email address already exists.');
        }

        const passwordHash = await User.hashPassword(password);
        const user = await User.create({
            name: cleanName,
            email: cleanEmail,
            passwordHash,
            role: cleanRole,
            whatsappNumber: normalizedWa,
            phone: String(phone || normalizedWa || '').trim(),
            shippingAddress: String(shippingAddress || '').trim(),
            status: USER_STATUS.ACTIVE,
            lastLoginAt: new Date()
        });

        const { accessToken } = await issueAuthSession(res, user, req);
        await recordAudit({
            actor: user,
            action: 'USER_REGISTERED',
            targetType: 'User',
            targetId: user._id,
            targetLabel: `${user.email} (${user.role})`,
            details: cleanRole === USER_ROLES.SELLER
                ? `Registered as SELLER with WhatsApp ${normalizedWa}`
                : 'Registered as BUYER',
            ipAddress: req.ip
        });

        const payload = await buildSessionPayload(user);
        return res.status(201).json({
            message:
                cleanRole === USER_ROLES.SELLER
                    ? 'Seller account created! Complete your shop profile to start selling.'
                    : 'Buyer account created! Welcome to Éternelle Gems.',
            accessToken,
            ...payload
        });
    })
);

router.post(
    '/login',
    authLimiter,
    asyncHandler(async (req, res) => {
        const { email, password } = req.body || {};
        const cleanEmail = String(email || '').trim().toLowerCase();

        if (!validateEmail(cleanEmail) || typeof password !== 'string' || !password) {
            throw new HttpError(400, 'Email address and password are required.');
        }

        const user = await User.findOne({ email: cleanEmail }).select(
            '+passwordHash +failedLoginAttempts +lockUntil'
        );

        if (!user) {
            throw new HttpError(401, 'Invalid email address or password.');
        }

        if (user.status === USER_STATUS.BANNED) {
            const reason = user.banReason ? ` Reason: ${user.banReason}` : '';
            throw new HttpError(403, `This account has been permanently banned.${reason}`);
        }
        if (user.status !== USER_STATUS.ACTIVE) {
            throw new HttpError(403, 'This account has been suspended. Please contact platform governance.');
        }

        if (user.isLocked()) {
            const mins = Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000);
            throw new HttpError(
                423,
                `Account temporarily locked due to repeated failed attempts. Try again in ${mins} minute(s).`
            );
        }

        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
            if (user.failedLoginAttempts >= MAX_FAILED_ATTEMPTS) {
                user.lockUntil = new Date(Date.now() + LOCK_DURATION_MS);
                user.failedLoginAttempts = 0;
            }
            await user.save();
            throw new HttpError(401, 'Invalid email address or password.');
        }

        user.failedLoginAttempts = 0;
        user.lockUntil = null;
        user.lastLoginAt = new Date();
        await user.save();

        const { accessToken } = await issueAuthSession(res, user, req);
        await recordAudit({
            actor: user,
            action: 'USER_LOGIN',
            targetType: 'User',
            targetId: user._id,
            targetLabel: user.email,
            details: `Authenticated as ${user.role}`,
            ipAddress: req.ip
        });

        const payload = await buildSessionPayload(user);
        return res.json({
            message: `Welcome back, ${user.name}.`,
            accessToken,
            ...payload
        });
    })
);

router.post(
    '/refresh',
    asyncHandler(async (req, res) => {
        const rawRefresh = req.cookies && req.cookies[COOKIE_NAMES.REFRESH];
        if (!rawRefresh) {
            clearAuthCookies(res, req);
            throw new HttpError(401, 'No refresh session found.');
        }

        let decoded;
        try {
            decoded = verifyRefreshToken(rawRefresh);
        } catch {
            clearAuthCookies(res, req);
            throw new HttpError(401, 'Refresh token expired or invalid. Please sign in again.');
        }

        const tokenHash = hashToken(rawRefresh);
        const stored = await RefreshToken.findOne({ tokenHash });
        if (!stored || stored.revokedAt || stored.expiresAt.getTime() < Date.now()) {
            clearAuthCookies(res, req);
            throw new HttpError(401, 'Session has been revoked. Please sign in again.');
        }

        const user = await User.findById(decoded.sub);
        if (!user || user.status !== USER_STATUS.ACTIVE) {
            clearAuthCookies(res, req);
            throw new HttpError(401, 'Account unavailable.');
        }

        stored.revokedAt = new Date();
        await stored.save();

        const { accessToken } = await issueAuthSession(res, user, req);
        const payload = await buildSessionPayload(user);
        return res.json({ accessToken, ...payload });
    })
);

router.post(
    '/logout',
    asyncHandler(async (req, res) => {
        const rawRefresh = req.cookies && req.cookies[COOKIE_NAMES.REFRESH];
        await revokeRefreshToken(rawRefresh);
        clearAuthCookies(res, req);
        return res.json({ message: 'Signed out securely.' });
    })
);

router.post(
    '/logout-all',
    authenticate,
    asyncHandler(async (req, res) => {
        await revokeAllUserSessions(req.user._id);
        clearAuthCookies(res, req);
        return res.json({ message: 'Signed out of all active devices.' });
    })
);

router.get(
    '/me',
    authenticate,
    asyncHandler(async (req, res) => {
        const payload = await buildSessionPayload(req.user);
        return res.json(payload);
    })
);

router.patch(
    '/profile',
    authenticate,
    asyncHandler(async (req, res) => {
        const { name, whatsappNumber, phone, shippingAddress, syncShopWhatsapp } = req.body || {};

        if (name !== undefined) {
            const cleanName = String(name).trim();
            if (cleanName.length < 2 || cleanName.length > 100) {
                throw new HttpError(400, 'Name must be between 2 and 100 characters.');
            }
            req.user.name = cleanName;
        }

        if (whatsappNumber !== undefined) {
            const trimmed = String(whatsappNumber).trim();
            if (req.user.role === USER_ROLES.SELLER || trimmed) {
                const waCheck = normalizeWhatsAppNumber(trimmed);
                if (!waCheck.valid) {
                    throw new HttpError(400, waCheck.message);
                }
                req.user.whatsappNumber = waCheck.e164;
                if (req.user.role === USER_ROLES.SELLER && syncShopWhatsapp !== false) {
                    await Shop.updateOne(
                        { ownerId: req.user._id },
                        { $set: { whatsappNumber: waCheck.e164 } }
                    );
                }
            } else {
                req.user.whatsappNumber = '';
            }
        }

        if (phone !== undefined) {
            req.user.phone = String(phone).trim().slice(0, 40);
        }

        if (shippingAddress !== undefined) {
            req.user.shippingAddress = String(shippingAddress).trim().slice(0, 300);
        }

        await req.user.save();
        const payload = await buildSessionPayload(req.user);
        return res.json({ message: 'Profile updated.', ...payload });
    })
);

router.post(
    '/change-password',
    authenticate,
    asyncHandler(async (req, res) => {
        const { currentPassword, newPassword, confirmPassword } = req.body || {};

        const userWithHash = await User.findById(req.user._id).select('+passwordHash');
        if (!userWithHash) throw new HttpError(404, 'User not found.');

        const matches = await userWithHash.comparePassword(String(currentPassword || ''));
        if (!matches) {
            throw new HttpError(400, 'Current password is incorrect.');
        }

        const strength = validatePasswordStrength(newPassword);
        if (!strength.valid) {
            throw new HttpError(400, strength.message);
        }

        if (confirmPassword !== undefined && newPassword !== confirmPassword) {
            throw new HttpError(400, 'New password and confirmation do not match.');
        }

        userWithHash.passwordHash = await User.hashPassword(newPassword);
        await userWithHash.save();

        await revokeAllUserSessions(userWithHash._id);
        const { accessToken } = await issueAuthSession(res, userWithHash, req);

        await recordAudit({
            actor: userWithHash,
            action: 'PASSWORD_CHANGED',
            targetType: 'User',
            targetId: userWithHash._id,
            targetLabel: userWithHash.email,
            details: 'Password updated and previous refresh tokens revoked.',
            ipAddress: req.ip
        });

        return res.json({ message: 'Password updated successfully.', accessToken });
    })
);

module.exports = router;
