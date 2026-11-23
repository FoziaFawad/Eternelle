class AdminService {
    static verifyShop(shopId) {
        const shop = ShopRepository.getById(shopId);
        if (!shop) return;
        shop.status = SHOP_STATUS.VERIFIED;
        ShopRepository.save(shop);
        AuditRepository.record('Admin Sovereign', 'SHOP_VERIFIED', `${shop.name} (${shop.id})`, 'Approved storefront for live marketplace trading.');
    }

    static suspendShop(shopId) {
        const shop = ShopRepository.getById(shopId);
        if (!shop) return;
        shop.status = SHOP_STATUS.SUSPENDED;
        ShopRepository.save(shop);
        AuditRepository.record('Admin Sovereign', 'SHOP_SUSPENDED', `${shop.name} (${shop.id})`, 'Suspended storefront visibility pending compliance review.');
    }

    static setProductStatus(productId, status) {
        const prod = ProductRepository.getById(productId);
        if (!prod) return;
        prod.status = status;
        ProductRepository.save(prod);
        AuditRepository.record('Admin Sovereign', `PRODUCT_${status}`, `${prod.title} (${prod.id})`, `Changed listing status to ${status}.`);
    }

    static toggleUserSuspension(userId) {
        const user = UserRepository.getById(userId);
        if (!user || user.role === ROLES.ADMIN) return;
        user.status = user.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
        UserRepository.save(user);
        AuditRepository.record('Admin Sovereign', `USER_${user.status}`, `${user.name} (${user.email})`, `Account status set to ${user.status}.`);
    }

    static updateCommissionRate(newRate) {
        const rate = parseFloat(newRate);
        if (isNaN(rate) || rate < 0 || rate > 50) return;
        const fees = StorageAdapter.get(STORAGE_KEYS.FEES, { commissionRate: 8.5, listingFee: 15.0 });
        fees.commissionRate = rate;
        StorageAdapter.set(STORAGE_KEYS.FEES, fees);
        AuditRepository.record('Admin Sovereign', 'FEE_UPDATED', 'Platform Commission', `Updated marketplace commission rate to ${rate}%.`);
    }
}
