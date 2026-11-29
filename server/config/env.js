require('dotenv').config();

function requireEnv(name) {
    const val = process.env[name];
    if (!val || !val.trim()) {
        throw new Error(
            `Missing required environment variable: ${name}. Add it in your hosting dashboard Environment Variables (or local .env).`
        );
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
    isProd: process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL || process.env.RENDER || process.env.RAILWAY_ENVIRONMENT),
    port: parseInt(process.env.PORT || '8080', 10),
    clientOrigin: allowedOrigins[0] || 'http://localhost:8080',
    allowedOrigins,
    mongodb: {
        uri: requireEnv('MONGODB_URI'),
        dbName: process.env.MONGODB_DB_NAME || 'eternelle_gems'
    },
    jwt: {
        accessSecret: requireEnv('JWT_ACCESS_SECRET'),
        refreshSecret: requireEnv('JWT_REFRESH_SECRET'),
        accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
        refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
        refreshExpiresMs: 7 * 24 * 60 * 60 * 1000
    },
    whatsapp: {
        provider: (process.env.WHATSAPP_PROVIDER || 'auto').toLowerCase(),
        wati: {
            endpoint: (process.env.WATI_API_ENDPOINT || '').trim().replace(/\/+$/, ''),
            accessToken: (process.env.WATI_ACCESS_TOKEN || '').trim(),
            templateName: (process.env.WATI_TEMPLATE_NAME || '').trim(),
            fallbackTemplateName: (
                process.env.WATI_FALLBACK_TEMPLATE_NAME || 'shopify_default_order_complete_v5'
            ).trim(),
            channelNumber: (process.env.WATI_CHANNEL_NUMBER || '').trim()
        },
        meta: {
            accessToken: (process.env.WHATSAPP_CLOUD_ACCESS_TOKEN || '').trim(),
            phoneNumberId: (process.env.WHATSAPP_CLOUD_PHONE_NUMBER_ID || '').trim(),
            apiVersion: (process.env.WHATSAPP_CLOUD_API_VERSION || 'v21.0').trim()
        },
        twilio: {
            accountSid: (process.env.TWILIO_ACCOUNT_SID || '').trim(),
            authToken: (process.env.TWILIO_AUTH_TOKEN || '').trim(),
            from: (process.env.TWILIO_WHATSAPP_FROM || '').trim()
        },
        ultramsg: {
            instanceId: (process.env.ULTRAMSG_INSTANCE_ID || '').trim(),
            token: (process.env.ULTRAMSG_TOKEN || '').trim()
        },
        webhook: {
            url: (process.env.WHATSAPP_WEBHOOK_URL || '').trim(),
            secret: (process.env.WHATSAPP_WEBHOOK_SECRET || '').trim()
        }
    }
};

module.exports = config;
