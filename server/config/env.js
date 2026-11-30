require('dotenv').config();

const missingEnvVars = [];

function readRequiredEnv(name) {
    const val = process.env[name];
    if (!val || !val.trim()) {
        missingEnvVars.push(name);
        return '';
    }
    return val.trim();
}

function normalizeOrigin(url) {
    const trimmed = String(url || '').trim().replace(/\/+$/, '');
    if (!trimmed) return '';
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return `https://${trimmed}`;
}

function buildAllowedOrigins() {
    const raw = [
        ...(process.env.CLIENT_ORIGIN || '').split(','),
        process.env.RENDER_EXTERNAL_URL || '',
        process.env.RAILWAY_PUBLIC_DOMAIN || '',
        process.env.VERCEL_URL || '',
        process.env.VERCEL_PROJECT_PRODUCTION_URL || ''
    ];

    const set = new Set();
    for (const entry of raw) {
        const norm = normalizeOrigin(entry);
        if (norm) set.add(norm);
    }
    if (set.size === 0) {
        set.add('http://localhost:8080');
    }
    return Array.from(set);
}

const allowedOrigins = buildAllowedOrigins();

const config = {
    nodeEnv: process.env.NODE_ENV || 'development',
    isProd:
        process.env.NODE_ENV === 'production' ||
        Boolean(process.env.VERCEL || process.env.RENDER || process.env.RAILWAY_ENVIRONMENT),
    port: parseInt(process.env.PORT || '8080', 10),
    clientOrigin: allowedOrigins[0] || 'http://localhost:8080',
    allowedOrigins,
    missingEnvVars,
    mongodb: {
        uri: readRequiredEnv('MONGODB_URI'),
        dbName: process.env.MONGODB_DB_NAME || 'eternelle_gems'
    },
    jwt: {
        accessSecret: readRequiredEnv('JWT_ACCESS_SECRET'),
        refreshSecret: readRequiredEnv('JWT_REFRESH_SECRET'),
        accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
        refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
        refreshExpiresMs: 7 * 24 * 60 * 60 * 1000
    },
    email: {
        host: (process.env.SMTP_HOST || '').trim(),
        port: parseInt(process.env.SMTP_PORT || '587', 10),
        secure: String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true',
        user: (process.env.SMTP_USER || '').trim(),
        pass: (process.env.SMTP_PASS || '').trim(),
        from: (process.env.EMAIL_FROM || process.env.SMTP_USER || '').trim(),
        fromName: (process.env.EMAIL_FROM_NAME || 'Éternelle Gems').trim()
    },
    cloudinary: (() => {
        let cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
        let apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
        let apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();
        const url = (process.env.CLOUDINARY_URL || '').trim();
        if ((!cloudName || !apiKey || !apiSecret) && url.startsWith('cloudinary://')) {
            try {
                const parsed = new URL(url);
                cloudName = cloudName || parsed.hostname;
                apiKey = apiKey || decodeURIComponent(parsed.username);
                apiSecret = apiSecret || decodeURIComponent(parsed.password);
            } catch {
                // Ignore malformed URL
            }
        }
        return { cloudName, apiKey, apiSecret, url };
    })()
};

module.exports = config;
