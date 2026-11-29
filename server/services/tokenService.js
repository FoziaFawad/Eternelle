const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { RefreshToken } = require('../models/RefreshToken');

const COOKIE_NAMES = Object.freeze({
    ACCESS: 'eternelle_access_token',
    REFRESH: 'eternelle_refresh_token'
});

function hashToken(rawToken) {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function signAccessToken(user) {
    return jwt.sign(
        {
            sub: user._id.toString(),
            role: user.role,
            email: user.email
        },
        config.jwt.accessSecret,
        { expiresIn: config.jwt.accessExpiresIn }
    );
}

function signRefreshToken(user) {
    const jti = crypto.randomBytes(24).toString('hex');
    return jwt.sign(
        {
            sub: user._id.toString(),
            jti
        },
        config.jwt.refreshSecret,
        { expiresIn: config.jwt.refreshExpiresIn }
    );
}

function verifyAccessToken(token) {
    return jwt.verify(token, config.jwt.accessSecret);
}

function verifyRefreshToken(token) {
    return jwt.verify(token, config.jwt.refreshSecret);
}

function getCookieOptions(maxAgeMs) {
    return {
        httpOnly: true,
        secure: config.isProd,
        sameSite: 'lax',
        path: '/',
        maxAge: maxAgeMs
    };
}

async function issueAuthSession(res, user, req) {
    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    const tokenHash = hashToken(refreshToken);

    await RefreshToken.create({
        userId: user._id,
        tokenHash,
        userAgent: (req.headers['user-agent'] || '').slice(0, 250),
        ipAddress: req.ip || '',
        expiresAt: new Date(Date.now() + config.jwt.refreshExpiresMs)
    });

    res.cookie(COOKIE_NAMES.ACCESS, accessToken, getCookieOptions(15 * 60 * 1000));
    res.cookie(COOKIE_NAMES.REFRESH, refreshToken, getCookieOptions(config.jwt.refreshExpiresMs));

    return { accessToken };
}

function clearAuthCookies(res) {
    res.clearCookie(COOKIE_NAMES.ACCESS, { path: '/' });
    res.clearCookie(COOKIE_NAMES.REFRESH, { path: '/' });
}

async function revokeRefreshToken(rawToken) {
    if (!rawToken) return;
    const tokenHash = hashToken(rawToken);
    await RefreshToken.updateOne({ tokenHash }, { $set: { revokedAt: new Date() } });
}

async function revokeAllUserSessions(userId) {
    await RefreshToken.updateMany(
        { userId, revokedAt: null },
        { $set: { revokedAt: new Date() } }
    );
}

module.exports = {
    COOKIE_NAMES,
    hashToken,
    signAccessToken,
    verifyAccessToken,
    verifyRefreshToken,
    issueAuthSession,
    clearAuthCookies,
    revokeRefreshToken,
    revokeAllUserSessions
};
