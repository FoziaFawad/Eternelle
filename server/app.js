const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const mongoose = require('mongoose');
const config = require('./config/env');
const { noSqlSanitizer, apiLimiter, errorHandler } = require('./middleware/security');

const authRoutes = require('./routes/auth.routes');
const categoriesRoutes = require('./routes/categories.routes');
const shopsRoutes = require('./routes/shops.routes');
const productsRoutes = require('./routes/products.routes');
const cartRoutes = require('./routes/cart.routes');
const ordersRoutes = require('./routes/orders.routes');
const notificationsRoutes = require('./routes/notifications.routes');
const adminRoutes = require('./routes/admin.routes');

const app = express();

app.set('trust proxy', 1);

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
                connectSrc: ["'self'", 'http://localhost:8080', 'http://127.0.0.1:8080']
            }
        },
        crossOriginEmbedderPolicy: false
    })
);

const LOCAL_DEV_ORIGIN_RE = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;

app.use(
    cors({
        origin(origin, callback) {
            if (!origin) return callback(null, true);
            if (origin === config.clientOrigin) return callback(null, true);
            if (!config.isProd && LOCAL_DEV_ORIGIN_RE.test(origin)) {
                return callback(null, true);
            }
            return callback(new Error(`Origin ${origin} not allowed by CORS`));
        },
        credentials: true
    })
);

if (config.nodeEnv !== 'test') {
    app.use(morgan('dev'));
}

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());
app.use(noSqlSanitizer);

app.get('/api/health', (_req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(dbReady ? 200 : 503).json({
        status: dbReady ? 'ok' : 'degraded',
        database: dbReady ? 'connected' : 'disconnected',
        timestamp: new Date().toISOString()
    });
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
