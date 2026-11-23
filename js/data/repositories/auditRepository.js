class AuditRepository {
    static getAll() {
        return StorageAdapter.get(STORAGE_KEYS.AUDIT_LOGS, []);
    }

    static record(actor, action, target, details) {
        const logs = this.getAll();
        const now = new Date();
        const timestamp = now.toISOString().replace('T', ' ').slice(0, 16);
        logs.unshift({
            id: 'LOG-' + Math.floor(1000 + Math.random() * 9000),
            timestamp,
            actor,
            action,
            target,
            details
        });
        StorageAdapter.set(STORAGE_KEYS.AUDIT_LOGS, logs);
    }
}
