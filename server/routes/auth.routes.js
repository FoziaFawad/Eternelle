const express = require('express');
const crypto = require('crypto');
const config = require('../config/env');
const { User, USER_ROLES, USER_STATUS } = require('../models/User');
const { PendingRegistration } = require('../models/PendingRegistration');
const { RefreshToken } = require('../models/RefreshToken');
const { Shop } = require('../models/Shop');
const { Notification } = require('../models/Notification');
const { authenticate } = require('../middleware/auth');
const { authLimiter, asyncHandler, HttpError } = require('../middleware/security');
const { validateEmail, validatePasswordStrength } = require('../middleware/validate');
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
const { sendVerificationCodeEmail, getEmailConfigStatus } = require('../services/emailService');

const router = express.Router();

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;
const OTP_EXPIRY_MINUTES = 10;
const OTP_EXPIRY_MS = OTP_EXPIRY_MINUTES * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
const OTP_MAX_RESENDS = 5;

function hashOtp(code) {
    return crypto.createHash('sha256').update(String(code)).digest('hex');
}

function generateSixDigitCode() {
    return String(crypto.randomInt(100000, 999999));
}

function constantTimeHashEquals(hashA, hashB) {
    try {
        const bufA = Buffer.from(String(hashA || ''), 'hex');
        const bufB = Buffer.from(String(hashB || ''), 'hex');
        if (bufA.length === 0 || bufA.length !== bufB.length) return false;
        return crypto.timingSafeEqual(bufA, bufB);
    } catch {
        return false;
    }
}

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
        emailGateway: getEmailConfigStatus()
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

        const existing = await User.findOne({ email: cleanEmail });
        if (existing) {
            throw new HttpError(409, 'An account with this email address already exists.');
        }

        const code = generateSixDigitCode();
        const codeHash = hashOtp(code);
        const passwordHash = await User.hashPassword(password);
        const now = new Date();
        const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MS);

        await PendingRegistration.findOneAndUpdate(
            { email: cleanEmail },
            {
                name: cleanName,
                email: cleanEmail,
                passwordHash,
                role: cleanRole,
                phone: String(phone || '').trim().slice(0, 40),
                shippingAddress: String(shippingAddress || '').trim().slice(0, 300),
                codeHash,
                attempts: 0,
                resendCount: 0,
                lastSentAt: now,
                expiresAt
            },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        const dispatch = await sendVerificationCodeEmail({
            name: cleanName,
            email: cleanEmail,
            role: cleanRole,
            code,
            expiresInMinutes: OTP_EXPIRY_MINUTES
        });

        if (dispatch.status === 'FAILED') {
            await PendingRegistration.deleteOne({ email: cleanEmail });
            throw new HttpError(
                503,
                dispatch.error || 'Could not send verification email right now. Please try again shortly.'
            );
        }

        if (!config.isProd) {
            console.log(
                `[Auth Verification] ${cleanEmail} (${cleanRole}) | Code: ${code}${dispatch.previewUrl ? ` | Preview: ${dispatch.previewUrl}` : ''}`
            );
        }

        return res.status(200).json({
            verificationRequired: true,
            email: cleanEmail,
            role: cleanRole,
            expiresInMinutes: OTP_EXPIRY_MINUTES,
            message: `We sent a 6-digit verification code to ${cleanEmail}. Enter the code to create your account.`,
            previewUrl: dispatch.previewUrl || ''
        });
    })
);

router.post(
    '/verify-email',
    authLimiter,
    asyncHandler(async (req, res) => {
        const { email, code } = req.body || {};
        const cleanEmail = String(email || '').trim().toLowerCase();
        const cleanCode = String(code || '').replace(/\s+/g, '');

        if (!validateEmail(cleanEmail)) {
            throw new HttpError(400, 'Please enter a valid email address.');
        }

        if (!/^\d{6}$/.test(cleanCode)) {
            throw new HttpError(400, 'Please enter the 6-digit verification code from your email.');
        }

        const pending = await PendingRegistration.findOne({ email: cleanEmail });
        if (!pending) {
            throw new HttpError(
                400,
                'Verification code expired or not found. Please fill out the registration form to request a new code.'
            );
        }

        if (pending.expiresAt.getTime() < Date.now()) {
            await PendingRegistration.deleteOne({ _id: pending._id });
            throw new HttpError(
                400,
                'This verification code has expired. Please register again to receive a fresh code.'
            );
        }

        if (pending.attempts >= OTP_MAX_ATTEMPTS) {
            await PendingRegistration.deleteOne({ _id: pending._id });
            throw new HttpError(
                429,
                'Too many incorrect verification attempts. Please register again to receive a new code.'
            );
        }

        const incomingHash = hashOtp(cleanCode);
        if (!constantTimeHashEquals(incomingHash, pending.codeHash)) {
            pending.attempts += 1;
            if (pending.attempts >= OTP_MAX_ATTEMPTS) {
                await PendingRegistration.deleteOne({ _id: pending._id });
                throw new HttpError(
                    429,
                    'Too many incorrect verification attempts. Please register again to receive a new code.'
                );
            }
            await pending.save();
            const remaining = OTP_MAX_ATTEMPTS - pending.attempts;
            throw new HttpError(
                400,
                `Invalid verification code. You have ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
            );
        }

        const alreadyExists = await User.findOne({ email: cleanEmail });
        if (alreadyExists) {
            await PendingRegistration.deleteOne({ _id: pending._id });
            throw new HttpError(409, 'An account with this email already exists. Please sign in.');
        }

        const user = await User.create({
            name: pending.name,
            email: pending.email,
            passwordHash: pending.passwordHash,
            role: pending.role,
            phone: pending.phone,
            shippingAddress: pending.shippingAddress,
            emailVerified: true,
            status: USER_STATUS.ACTIVE
        });

        await PendingRegistration.deleteOne({ _id: pending._id });

        await recordAudit({
            actor: user,
            action: 'USER_REGISTERED',
            targetType: 'User',
            targetId: user._id,
            targetLabel: `${user.email} (${user.role})`,
            details: `Email verified and registered as ${user.role}`,
            ipAddress: req.ip
        });

        return res.status(201).json({
            verified: true,
            email: user.email,
            role: user.role,
            message:
                user.role === USER_ROLES.SELLER
                    ? 'Email verified and your Seller account has been created! Please sign in below.'
                    : 'Email verified and your account has been created! Please sign in below.'
        });
    })
);

router.post(
    '/resend-verification',
    authLimiter,
    asyncHandler(async (req, res) => {
        const cleanEmail = String((req.body && req.body.email) || '').trim().toLowerCase();
        if (!validateEmail(cleanEmail)) {
            throw new HttpError(400, 'Please provide a valid email address.');
        }

        const pending = await PendingRegistration.findOne({ email: cleanEmail });
        if (!pending) {
            throw new HttpError(
                404,
                'No pending verification found for this email. Please complete the sign-up form again.'
            );
        }

        const elapsedMs = Date.now() - new Date(pending.lastSentAt || 0).getTime();
        if (elapsedMs < OTP_RESEND_COOLDOWN_MS) {
            const waitSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsedMs) / 1000);
            throw new HttpError(
                429,
                `Please wait ${waitSec} second${waitSec === 1 ? '' : 's'} before requesting another code.`
            );
        }

        if (pending.resendCount >= OTP_MAX_RESENDS) {
            throw new HttpError(
                429,
                'Maximum code resends reached. Please start registration again.'
            );
        }

        const code = generateSixDigitCode();
        const now = new Date();
        pending.codeHash = hashOtp(code);
        pending.attempts = 0;
        pending.resendCount += 1;
        pending.lastSentAt = now;
        pending.expiresAt = new Date(now.getTime() + OTP_EXPIRY_MS);
        await pending.save();

        const dispatch = await sendVerificationCodeEmail({
            name: pending.name,
            email: pending.email,
            role: pending.role,
            code,
            expiresInMinutes: OTP_EXPIRY_MINUTES
        });

        if (dispatch.status === 'FAILED') {
            throw new HttpError(
                503,
                dispatch.error || 'Could not resend verification email right now. Please try again.'
            );
        }

        if (!config.isProd) {
            console.log(
                `[Auth Verification Resent] ${pending.email} (${pending.role}) | Code: ${code}${dispatch.previewUrl ? ` | Preview: ${dispatch.previewUrl}` : ''}`
            );
        }

        return res.json({
            message: `A fresh 6-digit verification code has been sent to ${pending.email}.`,
            expiresInMinutes: OTP_EXPIRY_MINUTES,
            previewUrl: dispatch.previewUrl || ''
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
            const hasPending = await PendingRegistration.exists({ email: cleanEmail });
            if (hasPending) {
                throw new HttpError(
                    403,
                    'Your email is not verified yet. Please complete email verification to finish creating your account.'
                );
            }
            throw new HttpError(401, 'Invalid email address or password.');
        }

        if (user.emailVerified === false) {
            throw new HttpError(403, 'Please verify your email address before signing in.');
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
        const { name, phone, shippingAddress } = req.body || {};

        if (name !== undefined) {
            const cleanName = String(name).trim();
            if (cleanName.length < 2 || cleanName.length > 100) {
                throw new HttpError(400, 'Name must be between 2 and 100 characters.');
            }
            req.user.name = cleanName;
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
