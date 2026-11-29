const mongoose = require('mongoose');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validateEmail(email) {
    if (typeof email !== 'string') return false;
    return EMAIL_REGEX.test(email.trim().toLowerCase());
}

function validatePasswordStrength(password) {
    if (typeof password !== 'string') {
        return { valid: false, message: 'Password is required.' };
    }
    if (password.length < 8) {
        return { valid: false, message: 'Password must be at least 8 characters long.' };
    }
    if (password.length > 128) {
        return { valid: false, message: 'Password must not exceed 128 characters.' };
    }
    if (!/[A-Z]/.test(password)) {
        return { valid: false, message: 'Password must include at least one uppercase letter.' };
    }
    if (!/[a-z]/.test(password)) {
        return { valid: false, message: 'Password must include at least one lowercase letter.' };
    }
    if (!/[0-9]/.test(password)) {
        return { valid: false, message: 'Password must include at least one number.' };
    }
    if (!/[^A-Za-z0-9]/.test(password)) {
        return { valid: false, message: 'Password must include at least one special character (e.g. !@#$%^&*).' };
    }
    return { valid: true };
}

function slugify(value) {
    return String(value || '')
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 80) || 'item';
}

function isValidObjectId(id) {
    return typeof id === 'string' && mongoose.Types.ObjectId.isValid(id);
}

function sanitizeImageUrl(url, fallback = '') {
    if (typeof url !== 'string' || !url.trim()) return fallback;
    const trimmed = url.trim();
    if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/assets/')) {
        return trimmed;
    }
    return fallback;
}

module.exports = {
    validateEmail,
    validatePasswordStrength,
    slugify,
    isValidObjectId,
    sanitizeImageUrl
};
