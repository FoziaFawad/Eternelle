const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const mongoose = require('mongoose');
const config = require('./config/env');
const { connectDB } = require('./config/db');
const { ensureEssentialData } = require('./seed');
const { noSqlSanitizer, apiLimiter, HttpError, errorHandler } = require('./middleware/security');

const authRoutes = require('./routes/auth.routes');
const categoriesRoutes = require('./routes/categories.routes');
const shopsRoutes = require('./routes/shops.routes');
const productsRoutes = require('./routes/products.routes');
const cartRoutes = require('./routes/cart.routes');
const ordersRoutes = require('./routes/orders.routes');
const notificationsRoutes = require('./routes/notifications.routes');
const adminRoutes = require('./routes/admin.routes');
const uploadsRoutes = require('./routes/uploads.routes');

const app = express();

app.set('trust proxy', 1);

const connectSrcList = ["'self'", 'http://localhost:8080', 'http://127.0.0.1:8080', ...config.allowedOrigins];

app.use(
    helmet({
        contentSecurityPolicy: {
            directives: {
                defaultSrc: ["'self'"],
                scriptSrc: ["'self'", "'unsafe-inline'", 'https://cdnjs.cloudflare.com'],
                scriptSrcAttr: ["'unsafe-inline'"],
                styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
                fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
                imgSrc: ["'self'", 'data:', 'https:', 'http:'],
                connectSrc: [...new Set(connectSrcList)]
            }
        },
        crossOriginEmbedderPolicy: false
    })
);

const LOCAL_DEV_ORIGIN_RE = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;

function isOriginPermitted(origin, req) {
    if (!origin) return true;

    const cleanOrigin = origin.replace(/\/+$/, '');

    // Always allow same-origin requests (browsers send Origin on same-origin POST/PATCH/DELETE!)
    const reqHost = String(req.headers['x-forwarded-host'] || req.get('host') || '')
        .split(',')[0]
        .trim()
        .toLowerCase();
    try {
        const originHost = new URL(cleanOrigin).host.toLowerCase();
        if (reqHost && originHost === reqHost) {
            return true;
        }
    } catch {
        return false;
    }

    if (config.allowedOrigins.includes(cleanOrigin)) {
        return true;
    }

    if (!config.isProd && LOCAL_DEV_ORIGIN_RE.test(cleanOrigin)) {
        return true;
    }

    return false;
}

app.use(
    cors((req, callback) => {
        const origin = req.headers.origin;
        if (isOriginPermitted(origin, req)) {
            return callback(null, { origin: true, credentials: true });
        }
        return callback(new HttpError(403, `Origin ${origin} is not allowed by CORS. Add it to CLIENT_ORIGIN.`));
    })
);

if (config.nodeEnv !== 'test') {
    app.use(morgan('dev'));
}

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());
app.use(noSqlSanitizer);

// Ensure MongoDB connection & essential data (critical for serverless platforms like Vercel)
let dbInitPromise = null;
async function ensureDatabaseReady() {
    if (config.missingEnvVars.length > 0) {
        throw new Error(
            `Missing required environment variables in hosting settings: ${config.missingEnvVars.join(', ')}`
        );
    }
    if (mongoose.connection.readyState === 1 && dbInitPromise) {
        return dbInitPromise;
    }
    dbInitPromise = (async () => {
        await connectDB();
        await ensureEssentialData();
    })().catch((err) => {
        dbInitPromise = null;
        throw err;
    });
    return dbInitPromise;
}

app.get('/api/health', async (_req, res) => {
    try {
        await ensureDatabaseReady();
        return res.status(200).json({
            status: 'ok',
            database: 'connected',
            env: config.nodeEnv,
            timestamp: new Date().toISOString()
        });
    } catch (err) {
        return res.status(503).json({
            status: 'degraded',
            database: 'disconnected',
            error: err.message,
            timestamp: new Date().toISOString()
        });
    }
});

app.use('/api', async (_req, _res, next) => {
    try {
        await ensureDatabaseReady();
        return next();
    } catch (err) {
        console.error('[MongoDB] Middleware connection failed:', err.message);
        const msg =
            config.missingEnvVars.length > 0
                ? err.message
                : 'Database temporarily unavailable. Verify MONGODB_URI and MongoDB Atlas Network Access (allow 0.0.0.0/0).';
        return next(new HttpError(503, msg));
    }
});

app.use('/api', apiLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/categories', categoriesRoutes);
app.use('/api/shops', shopsRoutes);
app.use('/api/products', productsRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/uploads', uploadsRoutes);

app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
});

// Static assets (expose only safe frontend folders, never server/ or .env)
const rootDir = path.resolve(__dirname, '..');
app.use('/assets', express.static(path.join(rootDir, 'assets')));
app.use('/css', express.static(path.join(rootDir, 'css')));
app.use('/js', express.static(path.join(rootDir, 'js')));

app.get('/', (_req, res) => {
    res.sendFile(path.join(rootDir, 'index.html'));
});

app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    return res.sendFile(path.join(rootDir, 'index.html'));
});

app.use(errorHandler);

module.exports = app;
