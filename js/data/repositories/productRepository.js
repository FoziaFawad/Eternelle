class ProductRepository {
    static getAll() {
        return StorageAdapter.get(STORAGE_KEYS.PRODUCTS, []);
    }

    static getPublicCatalog() {
        const verifiedShopIds = new Set(ShopRepository.getVerified().map(s => s.id));
        return this.getAll().filter(
            p => p.status === PRODUCT_STATUS.APPROVED && verifiedShopIds.has(p.shopId)
        );
    }

    static getById(id) {
        return this.getAll().find(p => p.id === id);
    }

    static getByShop(shopId) {
        return this.getAll().filter(p => p.shopId === shopId);
    }

    static save(product) {
        const products = this.getAll();
        if (product.id) {
            const idx = products.findIndex(p => p.id === product.id);
            if (idx !== -1) products[idx] = product;
            else products.unshift(product);
        } else {
            product.id = 'p_' + Date.now();
            products.unshift(product);
        }
        StorageAdapter.set(STORAGE_KEYS.PRODUCTS, products);
        return product;
    }

    static delete(id) {
        const products = this.getAll().filter(p => p.id !== id);
        StorageAdapter.set(STORAGE_KEYS.PRODUCTS, products);
    }
}
