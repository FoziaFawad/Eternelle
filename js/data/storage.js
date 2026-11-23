class StorageAdapter {
    static get(key, fallback = []) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (err) {
            console.error('Storage read error:', key, err);
            return fallback;
        }
    }

    static set(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch (err) {
            console.error('Storage write error:', key, err);
        }
    }

    static has(key) {
        return localStorage.getItem(key) !== null;
    }
}
