class UserRepository {
    static getAll() {
        return StorageAdapter.get(STORAGE_KEYS.USERS, []);
    }

    static getById(id) {
        return this.getAll().find(u => u.id === id);
    }

    static getByEmail(email) {
        return this.getAll().find(u => u.email.toLowerCase() === email.trim().toLowerCase());
    }

    static save(user) {
        const users = this.getAll();
        const idx = users.findIndex(u => u.id === user.id);
        if (idx !== -1) users[idx] = user;
        else users.push(user);
        StorageAdapter.set(STORAGE_KEYS.USERS, users);
        return user;
    }
}
