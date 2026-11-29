const { AuditLog } = require('../models/AuditLog');

async function recordAudit({ actor, action, targetType = '', targetId = '', targetLabel = '', details = '', ipAddress = '' }) {
    try {
        await AuditLog.create({
            actorId: actor && actor._id ? actor._id : null,
            actorName: actor && actor.name ? actor.name : 'System',
            actorRole: actor && actor.role ? actor.role : 'SYSTEM',
            action,
            targetType,
            targetId: targetId ? String(targetId) : '',
            targetLabel,
            details,
            ipAddress
        });
    } catch (err) {
        console.error('[AuditLog] Failed to record audit:', err.message);
    }
}

module.exports = { recordAudit };
