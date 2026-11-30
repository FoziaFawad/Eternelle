const express = require('express');
const multer = require('multer');
const { USER_ROLES } = require('../models/User');
const { authenticate, requireRole } = require('../middleware/auth');
const { asyncHandler, HttpError } = require('../middleware/security');
const {
    uploadImageBuffer,
    getCloudinaryStatus
} = require('../services/cloudinaryService');

const router = express.Router();

const ALLOWED_MIME_TYPES = new Set([
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/avif'
]);

// Use memoryStorage so uploads work identically locally and on read-only serverless hosts (Vercel)
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024 // 5 MB max
    },
    fileFilter: (_req, file, cb) => {
        if (!ALLOWED_MIME_TYPES.has(String(file.mimetype || '').toLowerCase())) {
            return cb(new HttpError(400, 'Please upload a valid image file (JPG, PNG, WEBP, GIF, or AVIF).'));
        }
        return cb(null, true);
    }
});

router.get(
    '/status',
    authenticate,
    requireRole(USER_ROLES.SELLER, USER_ROLES.ADMIN),
    (_req, res) => {
        return res.json(getCloudinaryStatus());
    }
);

router.post(
    '/image',
    authenticate,
    requireRole(USER_ROLES.SELLER, USER_ROLES.ADMIN),
    (req, res, next) => {
        upload.single('file')(req, res, (err) => {
            if (!err) return next();
            if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
                return next(new HttpError(400, 'Image size must be 5 MB or smaller.'));
            }
            return next(err);
        });
    },
    asyncHandler(async (req, res) => {
        if (!req.file || !req.file.buffer) {
            throw new HttpError(400, 'Please select an image file to upload.');
        }

        const folder = (req.body && req.body.folder) || (req.query && req.query.folder) || 'products';
        const uploaded = await uploadImageBuffer(req.file.buffer, { folder });

        return res.status(201).json({
            message: 'Image uploaded successfully.',
            ...uploaded
        });
    })
);

module.exports = router;
