const mongoose = require('mongoose');

const CATEGORY_TYPES = Object.freeze({
    PRODUCT: 'PRODUCT',
    SHOP: 'SHOP'
});

const categorySchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, 'Category name is required'],
            trim: true,
            maxlength: 80
        },
        slug: {
            type: String,
            required: true,
            lowercase: true,
            trim: true
        },
        type: {
            type: String,
            enum: Object.values(CATEGORY_TYPES),
            required: true,
            index: true
        },
        label: {
            type: String,
            trim: true,
            default: ''
        },
        subtitle: {
            type: String,
            trim: true,
            default: ''
        },
        image: {
            type: String,
            trim: true,
            default: ''
        },
        sortOrder: {
            type: Number,
            default: 0
        },
        isActive: {
            type: Boolean,
            default: true,
            index: true
        }
    },
    { timestamps: true }
);

categorySchema.index({ type: 1, slug: 1 }, { unique: true });
categorySchema.index({ type: 1, name: 1 }, { unique: true });

categorySchema.set('toJSON', {
    transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
    }
});

const Category = mongoose.model('Category', categorySchema);

module.exports = { Category, CATEGORY_TYPES };
