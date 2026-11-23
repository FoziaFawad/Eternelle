class ShopRepository {
    static getAll() {
        return StorageAdapter.get(STORAGE_KEYS.SHOPS, []);
    }

    static getVerified() {
        return this.getAll().filter(s => s.status === SHOP_STATUS.VERIFIED);
    }

    static getById(id) {
        return this.getAll().find(s => s.id === id);
    }

    static getBySlug(slug) {
        return this.getAll().find(s => s.slug === slug);
    }

    static save(shop) {
        const shops = this.getAll();
        const idx = shops.findIndex(s => s.id === shop.id);
        if (idx !== -1) shops[idx] = shop;
        else shops.push(shop);
        StorageAdapter.set(STORAGE_KEYS.SHOPS, shops);
        return shop;
    }
}
