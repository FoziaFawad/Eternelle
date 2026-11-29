const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
    {
        actorId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            default: null
        },
        actorName: { type: String, required: true },
        actorRole: { type: String, default: 'SYSTEM' },
        action: { type: String, required: true, index: true },
        targetType: { type: String, default: '' },
        targetId: { type: String, default: '' },
        targetLabel: { type: String, default: '' },
        details: { type: String, default: '' },
        ipAddress: { type: String, default: '' }
    },
    { timestamps: true }
);

auditLogSchema.set('toJSON', {
    transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
    }
});

const AuditLog = mongoose.model('AuditLog', auditLogSchema);

module.exports = { AuditLog };
