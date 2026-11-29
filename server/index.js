const mongoose = require('mongoose');
const config = require('./config/env');
const { connectDB } = require('./config/db');
const { ensureEssentialData } = require('./seed');
const app = require('./app');

async function start() {
    await connectDB();
    await ensureEssentialData();

    const server = app.listen(config.port, () => {
        console.log(`\n=========================================================`);
        console.log(`  Éternelle Gems Marketplace Server`);
        console.log(`  URL: http://localhost:${config.port}`);
        console.log(`  MongoDB Database: ${config.mongodb.dbName}`);
        console.log(`=========================================================\n`);
    });

    const shutdown = async (signal) => {
        console.log(`\n[Server] ${signal} received. Closing server & MongoDB...`);
        server.close(async () => {
            await mongoose.disconnect();
            process.exit(0);
        });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
    console.error('[Server] Fatal startup error:', err);
    process.exit(1);
});
