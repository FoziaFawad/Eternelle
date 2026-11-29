const mongoose = require('mongoose');

const platformSettingSchema = new mongoose.Schema(
    {
        key: {
            type: String,
            required: true,
            unique: true,
            default: 'global'
        },
        commissionRate: {
            type: Number,
            required: true,
            default: 8.5,
            min: 0,
            max: 50
        },
        listingFee: {
            type: Number,
            required: true,
            default: 15,
            min: 0
        },
        currency: {
            type: String,
            default: 'USD'
        },
        supportedMetals: {
            type: [String],
            default: ['18K Yellow Gold', '18K White Gold', '18K Rose Gold', 'Platinum', 'Silver 925']
        }
    },
    { timestamps: true }
);

platformSettingSchema.statics.getGlobal = async function getGlobal() {
    let setting = await this.findOne({ key: 'global' });
    if (!setting) {
        setting = await this.create({ key: 'global' });
    }
    return setting;
};

const PlatformSetting = mongoose.model('PlatformSetting', platformSettingSchema);

module.exports = { PlatformSetting };
