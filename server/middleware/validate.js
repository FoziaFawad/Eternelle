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

function normalizeWhatsAppNumber(input) {
    if (typeof input !== 'string' || !input.trim()) {
        return { valid: false, e164: '', digits: '', message: 'WhatsApp number is required.' };
    }
    let cleaned = input.trim().replace(/[\s\-().]/g, '');
    if (cleaned.startsWith('00')) {
        cleaned = '+' + cleaned.slice(2);
    }
    if (cleaned.startsWith('0')) {
        return {
            valid: false,
            e164: '',
            digits: '',
            message: 'Include country code without leading 0 (e.g. +923001234567 instead of 03001234567).'
        };
    }
    if (!cleaned.startsWith('+')) {
        cleaned = '+' + cleaned;
    }
    const digits = cleaned.replace(/\D/g, '');
    if (digits.startsWith('0') || digits.length < 10 || digits.length > 15) {
        return {
            valid: false,
            e164: '',
            digits: '',
            message: 'Enter a valid WhatsApp number with country code (10–15 digits, e.g. +923001234567).'
        };
    }
    if (digits.startsWith('92') && digits.length !== 12) {
        return {
            valid: false,
            e164: '',
            digits: '',
            message: 'Pakistan WhatsApp numbers must be 12 digits (+92 followed by 10 digits, e.g. +923001234567).'
        };
    }
    return { valid: true, e164: '+' + digits, digits };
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
    normalizeWhatsAppNumber,
    slugify,
    isValidObjectId,
    sanitizeImageUrl
};
