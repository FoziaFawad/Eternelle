const mongoose = require('mongoose');

const PRODUCT_STATUS = Object.freeze({
    APPROVED: 'APPROVED',
    FLAGGED: 'FLAGGED',
    DELISTED: 'DELISTED'
});

const productSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: [true, 'Product title is required'],
            trim: true,
            minlength: [2, 'Title must be at least 2 characters'],
            maxlength: [160, 'Title cannot exceed 160 characters']
        },
        slug: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            index: true
        },
        shopId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Shop',
            required: true,
            index: true
        },
        sellerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true
        },
        categoryId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Category',
            required: [true, 'Product category is required'],
            index: true
        },
        price: {
            type: Number,
            required: [true, 'Price is required'],
            min: [1, 'Price must be at least $1']
        },
        metal: {
            type: String,
            required: [true, 'Metal specification is required'],
            trim: true,
            maxlength: 80
        },
        carat: {
            type: String,
            required: [true, 'Carat / weight is required'],
            trim: true,
            maxlength: 60
        },
        hallmark: {
            type: String,
            required: true,
            trim: true,
            maxlength: 80
        },
        image: {
            type: String,
            required: true,
            trim: true
        },
        description: {
            type: String,
            required: [true, 'Description is required'],
            trim: true,
            maxlength: 2000
        },
        stock: {
            type: Number,
            required: true,
            min: [0, 'Stock cannot be negative'],
            default: 1
        },
        featured: {
            type: Boolean,
            default: false
        },
        status: {
            type: String,
            enum: Object.values(PRODUCT_STATUS),
            default: PRODUCT_STATUS.APPROVED,
            index: true
        }
    },
    { timestamps: true }
);

productSchema.index({ title: 'text', description: 'text', metal: 'text', hallmark: 'text' });

productSchema.set('toJSON', {
    transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
    }
});

const Product = mongoose.model('Product', productSchema);

module.exports = { Product, PRODUCT_STATUS };
