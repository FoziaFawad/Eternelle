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

function detectCookieContext(req) {
    const forwardedProto = String((req && req.headers && req.headers['x-forwarded-proto']) || '')
        .split(',')[0]
        .trim()
        .toLowerCase();
    const isHttps = Boolean((req && req.secure) || forwardedProto === 'https');

    let isCrossOrigin = false;
    const origin = req && req.headers && req.headers.origin;
    const reqHost = String(
        (req && ((req.headers && req.headers['x-forwarded-host']) || (req.get && req.get('host')))) || ''
    )
        .split(',')[0]
        .trim()
        .toLowerCase();

    if (origin && reqHost) {
        try {
            const originHost = new URL(origin).host.toLowerCase();
            isCrossOrigin = originHost !== reqHost;
        } catch {
            isCrossOrigin = false;
        }
    }

    const secure = isHttps || (isCrossOrigin && config.isProd);
    const sameSite = isCrossOrigin && secure ? 'none' : 'lax';
    return { secure, sameSite };
}

function getCookieOptions(maxAgeMs, req) {
    const { secure, sameSite } = detectCookieContext(req);
    return {
        httpOnly: true,
        secure,
        sameSite,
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
        userAgent: ((req && req.headers && req.headers['user-agent']) || '').slice(0, 250),
        ipAddress: (req && req.ip) || '',
        expiresAt: new Date(Date.now() + config.jwt.refreshExpiresMs)
    });

    res.cookie(COOKIE_NAMES.ACCESS, accessToken, getCookieOptions(15 * 60 * 1000, req));
    res.cookie(COOKIE_NAMES.REFRESH, refreshToken, getCookieOptions(config.jwt.refreshExpiresMs, req));

    return { accessToken };
}

function clearAuthCookies(res, req) {
    const { secure, sameSite } = detectCookieContext(req);
    const opts = { httpOnly: true, secure, sameSite, path: '/' };
    res.clearCookie(COOKIE_NAMES.ACCESS, opts);
    res.clearCookie(COOKIE_NAMES.REFRESH, opts);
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
