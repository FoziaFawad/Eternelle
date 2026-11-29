require('dotenv').config();

function requireEnv(name) {
    const val = process.env[name];
    if (!val || !val.trim()) {
        throw new Error(`Missing required environment variable: ${name}`);
    }
    return val.trim();
}

const config = {
    nodeEnv: process.env.NODE_ENV || 'development',
    isProd: process.env.NODE_ENV === 'production',
    port: parseInt(process.env.PORT || '8080', 10),
    clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:8080',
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
