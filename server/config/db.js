const mongoose = require('mongoose');
const config = require('./env');

mongoose.set('strictQuery', true);

async function connectDB() {
    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }

    await mongoose.connect(config.mongodb.uri, {
        dbName: config.mongodb.dbName,
        maxPoolSize: 20,
        serverSelectionTimeoutMS: 10000,
        socketTimeoutMS: 45000
    });

    console.log(`[MongoDB] Connected to database "${config.mongodb.dbName}"`);
    return mongoose.connection;
}

module.exports = { connectDB };
