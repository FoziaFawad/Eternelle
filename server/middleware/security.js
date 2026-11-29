const rateLimit = require('express-rate-limit');

function sanitizeObject(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) {
        return obj.map(sanitizeObject);
    }
    const clean = {};
    for (const [key, value] of Object.entries(obj)) {
        if (key.startsWith('$') || key.includes('.')) {
            continue;
        }
        clean[key] = sanitizeObject(value);
    }
    return clean;
}

function noSqlSanitizer(req, _res, next) {
    if (req.body && typeof req.body === 'object') {
        req.body = sanitizeObject(req.body);
    }
    if (req.query && typeof req.query === 'object') {
        for (const key of Object.keys(req.query)) {
            if (key.startsWith('$') || key.includes('.')) {
                delete req.query[key];
            }
        }
    }
    next();
}

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        error: 'Too many authentication attempts. Please wait 15 minutes and try again.'
    }
});

const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 500,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        error: 'Rate limit exceeded. Please slow down your requests.'
    }
});

function asyncHandler(fn) {
    return function wrapped(req, res, next) {
        Promise.resolve(fn(req, res, next)).catch(next);
    };
}

class HttpError extends Error {
    constructor(status, message, details = null) {
        super(message);
        this.status = status;
        this.details = details;
    }
}

function errorHandler(err, _req, res, _next) {
    if (err instanceof HttpError) {
        return res.status(err.status).json({
            error: err.message,
            ...(err.details ? { details: err.details } : {})
        });
    }

    if (err && err.code === 11000) {
        const field = Object.keys(err.keyPattern || {})[0] || 'field';
        return res.status(409).json({
            error: `A record with that ${field} already exists.`
        });
    }

    if (err && err.name === 'ValidationError') {
        const messages = Object.values(err.errors || {}).map((e) => e.message);
        return res.status(400).json({
            error: messages[0] || 'Validation failed.',
            details: messages
        });
    }

    if (err && err.name === 'CastError') {
        return res.status(400).json({ error: 'Invalid identifier format.' });
    }

    console.error('[Server Error]', err);
    return res.status(500).json({
        error: 'An unexpected server error occurred. Please try again.'
    });
}

module.exports = {
    noSqlSanitizer,
    authLimiter,
    apiLimiter,
    asyncHandler,
    HttpError,
    errorHandler
};
