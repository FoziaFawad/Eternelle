const { v2: cloudinary } = require('cloudinary');
const config = require('../config/env');

let isInitialized = false;

function isCloudinaryConfigured() {
    return Boolean(
        config.cloudinary &&
            config.cloudinary.cloudName &&
            config.cloudinary.apiKey &&
            config.cloudinary.apiSecret
    );
}

function ensureConfigured() {
    if (!isCloudinaryConfigured()) {
        throw new Error(
            'Image storage is not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in environment variables.'
        );
    }
    if (!isInitialized) {
        cloudinary.config({
            cloud_name: config.cloudinary.cloudName,
            api_key: config.cloudinary.apiKey,
            api_secret: config.cloudinary.apiSecret,
            secure: true
        });
        isInitialized = true;
    }
}

function getCloudinaryStatus() {
    return {
        isConfigured: isCloudinaryConfigured(),
        cloudName: config.cloudinary ? config.cloudinary.cloudName : ''
    };
}

const ALLOWED_FOLDERS = new Set(['products', 'shops', 'categories', 'brand', 'general']);

function normalizeFolder(folder) {
    const clean = String(folder || 'general')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '');
    const sub = ALLOWED_FOLDERS.has(clean) ? clean : 'general';
    return `eternelle/${sub}`;
}

function uploadImageBuffer(buffer, { folder = 'products', publicId = undefined } = {}) {
    ensureConfigured();

    const targetFolder = normalizeFolder(folder);
    const options = {
        folder: targetFolder,
        resource_type: 'image',
        transformation: [
            { width: 1600, height: 1600, crop: 'limit' },
            { quality: 'auto', fetch_format: 'auto' }
        ]
    };
    if (publicId) {
        options.public_id = publicId;
        options.overwrite = true;
    }

    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
            if (error) return reject(error);
            return resolve({
                url: result.secure_url,
                publicId: result.public_id,
                width: result.width,
                height: result.height,
                format: result.format,
                bytes: result.bytes
            });
        });
        stream.end(buffer);
    });
}

async function uploadImageSource(source, { folder = 'general', publicId = undefined } = {}) {
    ensureConfigured();

    const targetFolder = normalizeFolder(folder);
    const options = {
        folder: targetFolder,
        resource_type: 'image',
        transformation: [
            { width: 1600, height: 1600, crop: 'limit' },
            { quality: 'auto', fetch_format: 'auto' }
        ]
    };
    if (publicId) {
        options.public_id = publicId;
        options.overwrite = true;
    }

    const result = await cloudinary.uploader.upload(source, options);
    return {
        url: result.secure_url,
        publicId: result.public_id,
        width: result.width,
        height: result.height,
        format: result.format,
        bytes: result.bytes
    };
}

async function deleteImage(publicId) {
    if (!publicId || !isCloudinaryConfigured()) return null;
    ensureConfigured();
    return cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
}

module.exports = {
    isCloudinaryConfigured,
    getCloudinaryStatus,
    uploadImageBuffer,
    uploadImageSource,
    deleteImage
};
