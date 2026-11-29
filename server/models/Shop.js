const mongoose = require('mongoose');

const SHOP_STATUS = Object.freeze({
    VERIFIED: 'VERIFIED',
    PENDING_REVIEW: 'PENDING_REVIEW',
    SUSPENDED: 'SUSPENDED'
});

const shopSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, 'Shop name is required'],
            trim: true,
            minlength: [2, 'Shop name must be at least 2 characters'],
            maxlength: [120, 'Shop name cannot exceed 120 characters']
        },
        slug: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            index: true
        },
        ownerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            unique: true,
            index: true
        },
        categoryId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Category',
            required: [true, 'Shop category is required'],
            index: true
        },
        origin: {
            type: String,
            required: [true, 'Origin city / location is required'],
            trim: true,
            maxlength: 120
        },
        description: {
            type: String,
            required: [true, 'Shop description is required'],
            trim: true,
            minlength: [10, 'Description must be at least 10 characters'],
            maxlength: 1200
        },
        specialties: {
            type: [String],
            default: []
        },
        banner: {
            type: String,
            trim: true,
            default: 'https://images.unsplash.com/photo-1603561591411-07134e71a2a9?auto=format&fit=crop&w=1000&q=85'
        },
        whatsappNumber: {
            type: String,
            required: [true, 'WhatsApp notification number is required'],
            trim: true
        },
        contactEmail: {
            type: String,
            trim: true,
            lowercase: true,
            default: ''
        },
        address: {
            type: String,
            trim: true,
            default: ''
        },
        status: {
            type: String,
            enum: Object.values(SHOP_STATUS),
            default: SHOP_STATUS.PENDING_REVIEW,
            index: true
        },
        rating: {
            type: Number,
            default: 5.0,
            min: 0,
            max: 5
        },
        salesCount: {
            type: Number,
            default: 0,
            min: 0
        }
    },
    { timestamps: true }
);

shopSchema.set('toJSON', {
    transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
    }
});

const Shop = mongoose.model('Shop', shopSchema);

module.exports = { Shop, SHOP_STATUS };
