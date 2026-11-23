class VendorService {
    static getActiveVendorShop() {
        const session = AuthService.getCurrentSession();
        if (!session.isLoggedIn || session.user.role !== ROLES.VENDOR) return null;
        return ShopRepository.getById(session.user.shopId) || ShopRepository.getAll().find(s => s.vendorId === session.user.id);
    }

    static createProduct(shop, formData) {
        const product = ProductRepository.save({
            title: formData.title.trim(),
            shopId: shop.id,
            shopSlug: shop.slug,
            shopName: shop.name,
            price: parseFloat(formData.price),
            category: formData.category,
            metal: formData.metal,
            carat: formData.carat.trim(),
            image: formData.image?.trim() || 'https://placehold.co/600x600/1a1a1a/c59f5d?text=' + encodeURIComponent(formData.title.slice(0, 18)),
            description: formData.description.trim(),
            stock: parseInt(formData.stock, 10) || 1,
            featured: true,
            status: PRODUCT_STATUS.APPROVED
        });

        AuditRepository.record(
            shop.name,
            'PRODUCT_PUBLISHED',
            `${product.title} (${product.id})`,
            `Listed at $${product.price.toLocaleString()} (${product.metal}, ${product.carat}).`
        );
        return product;
    }

    static updateShopProfile(shopId, updates) {
        const shop = ShopRepository.getById(shopId);
        if (!shop) return;
        shop.name = updates.name.trim();
        shop.origin = updates.origin.trim();
        shop.description = updates.description.trim();
        ShopRepository.save(shop);
    }
}
