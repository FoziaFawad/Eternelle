const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');
const config = require('../config/env');
const { connectDB } = require('../config/db');
const { Category } = require('../models/Category');
const { Shop } = require('../models/Shop');
const { Product } = require('../models/Product');
const { uploadImageSource, isCloudinaryConfigured } = require('../services/cloudinaryService');

function isAlreadyOnCloudinary(url) {
    if (!url) return false;
    return String(url).includes(`res.cloudinary.com/${config.cloudinary.cloudName}/`);
}

async function migrate() {
    if (!isCloudinaryConfigured()) {
        throw new Error('Cloudinary is not configured in .env');
    }

    await connectDB();

    const summary = {
        brandUploaded: 0,
        categoriesMigrated: 0,
        shopsMigrated: 0,
        productsMigrated: 0,
        skipped: 0,
        errors: []
    };

    // 1. Upload brand logo & favicon to Cloudinary (eternelle/brand)
    const rootDir = path.resolve(__dirname, '../..');
    for (const [file, pubId] of [
        ['assets/logo.png', 'eternelle-logo'],
        ['assets/favicon.png', 'eternelle-favicon']
    ]) {
        const full = path.join(rootDir, file);
        if (fs.existsSync(full)) {
            try {
                const res = await uploadImageSource(full, { folder: 'brand', publicId: pubId });
                summary.brandUploaded++;
                console.log(`[Brand] ${file} -> ${res.url}`);
            } catch (err) {
                summary.errors.push(`Brand ${file}: ${err.message}`);
            }
        }
    }

    // 2. Migrate Categories
    const categories = await Category.find();
    for (const cat of categories) {
        if (!cat.image || isAlreadyOnCloudinary(cat.image)) {
            summary.skipped++;
            continue;
        }
        try {
            const res = await uploadImageSource(cat.image, {
                folder: 'categories',
                publicId: `cat-${cat.slug}`
            });
            cat.image = res.url;
            await cat.save();
            summary.categoriesMigrated++;
            console.log(`[Category] ${cat.name} -> ${res.url}`);
        } catch (err) {
            summary.errors.push(`Category ${cat.name}: ${err.message}`);
        }
    }

    // 3. Migrate Shops
    const shops = await Shop.find();
    for (const shop of shops) {
        if (!shop.banner || isAlreadyOnCloudinary(shop.banner)) {
            summary.skipped++;
            continue;
        }
        try {
            const res = await uploadImageSource(shop.banner, {
                folder: 'shops',
                publicId: `shop-${shop.slug}`
            });
            shop.banner = res.url;
            await shop.save();
            summary.shopsMigrated++;
            console.log(`[Shop] ${shop.name} -> ${res.url}`);
        } catch (err) {
            summary.errors.push(`Shop ${shop.name}: ${err.message}`);
        }
    }

    // 4. Migrate Products
    const products = await Product.find();
    for (const prod of products) {
        if (!prod.image || isAlreadyOnCloudinary(prod.image)) {
            summary.skipped++;
            continue;
        }
        try {
            const res = await uploadImageSource(prod.image, {
                folder: 'products',
                publicId: `prod-${prod.slug}`
            });
            prod.image = res.url;
            await prod.save();
            summary.productsMigrated++;
            console.log(`[Product] ${prod.title} -> ${res.url}`);
        } catch (err) {
            summary.errors.push(`Product ${prod.title}: ${err.message}`);
        }
    }

    console.log('\n=== CLOUDINARY MIGRATION SUMMARY ===');
    console.log(JSON.stringify(summary, null, 2));
    await mongoose.disconnect();
}

migrate().catch((err) => {
    console.error('[Migration Failed]', err);
    process.exit(1);
});
