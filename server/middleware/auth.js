const { User, USER_STATUS } = require('../models/User');
const { COOKIE_NAMES, verifyAccessToken } = require('../services/tokenService');
const { HttpError } = require('./security');

function extractAccessToken(req) {
    if (req.cookies && req.cookies[COOKIE_NAMES.ACCESS]) {
        return req.cookies[COOKIE_NAMES.ACCESS];
    }
    const header = req.headers.authorization || '';
    if (header.startsWith('Bearer ')) {
        return header.slice(7).trim();
    }
    return null;
}

async function authenticate(req, _res, next) {
    try {
        const token = extractAccessToken(req);
        if (!token) {
            throw new HttpError(401, 'Authentication required. Please sign in.');
        }

        let payload;
        try {
            payload = verifyAccessToken(token);
        } catch (err) {
            if (err.name === 'TokenExpiredError') {
                throw new HttpError(401, 'Session expired. Refreshing credentials...', { code: 'TOKEN_EXPIRED' });
            }
            throw new HttpError(401, 'Invalid authentication token.');
        }

        const user = await User.findById(payload.sub);
        if (!user) {
            throw new HttpError(401, 'Account no longer exists.');
        }
        if (user.status === USER_STATUS.BANNED) {
            const reason = user.banReason ? ` Reason: ${user.banReason}` : '';
            throw new HttpError(403, `Your account has been banned by an administrator.${reason}`);
        }
        if (user.status !== USER_STATUS.ACTIVE) {
            throw new HttpError(403, 'Your account has been suspended. Please contact support.');
        }

        req.user = user;
        return next();
    } catch (err) {
        return next(err);
    }
}

async function optionalAuth(req, _res, next) {
    try {
        const token = extractAccessToken(req);
        if (!token) return next();
        const payload = verifyAccessToken(token);
        const user = await User.findById(payload.sub);
        if (user && user.status === USER_STATUS.ACTIVE) {
            req.user = user;
        }
    } catch {
        // Ignore invalid/expired token for optional routes
    }
    return next();
}

function requireRole(...allowedRoles) {
    return function roleGuard(req, _res, next) {
        if (!req.user) {
            return next(new HttpError(401, 'Authentication required.'));
        }
        if (!allowedRoles.includes(req.user.role)) {
            return next(
                new HttpError(
                    403,
                    `Access denied. Required role: ${allowedRoles.join(' or ')}.`
                )
            );
        }
        return next();
    };
}

module.exports = { authenticate, optionalAuth, requireRole };
