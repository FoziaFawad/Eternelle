class CartService {
    static getItems() {
        return StorageAdapter.get(STORAGE_KEYS.CART, []);
    }

    static getCount() {
        return this.getItems().reduce((sum, item) => sum + (item.qty || 1), 0);
    }

    static getSubtotal() {
        return this.getItems().reduce((sum, item) => sum + item.price * (item.qty || 1), 0);
    }

    static getGroupedByShop() {
        const groups = {};
        for (const item of this.getItems()) {
            const key = item.shopId || 's1';
            if (!groups[key]) {
                groups[key] = {
                    shopId: key,
                    shopName: item.shopName || 'Fawad Gems',
                    items: [],
                    subtotal: 0
                };
            }
            groups[key].items.push(item);
            groups[key].subtotal += item.price * (item.qty || 1);
        }
        return Object.values(groups);
    }

    static addItem(productId) {
        const product = ProductRepository.getById(productId);
        if (!product) return;
        if (product.stock <= 0) {
            showToast('This masterpiece is currently out of stock.', 'error');
            return;
        }

        const cart = this.getItems();
        const existing = cart.find(i => i.id === productId);
        if (existing) {
            if (existing.qty + 1 > product.stock) {
                showToast(`Maximum available stock (${product.stock}) reached.`, 'error');
                return;
            }
            existing.qty += 1;
        } else {
            cart.push({ ...product, qty: 1 });
        }

        StorageAdapter.set(STORAGE_KEYS.CART, cart);
        updateCartBadges();
        showToast(`Added "${product.title}" to shopping bag.`);
    }

    static updateQty(productId, delta) {
        const cart = this.getItems();
        const idx = cart.findIndex(i => i.id === productId);
        if (idx === -1) return;

        const product = ProductRepository.getById(productId);
        const nextQty = (cart[idx].qty || 1) + delta;

        if (nextQty <= 0) {
            cart.splice(idx, 1);
        } else if (product && nextQty > product.stock) {
            showToast(`Only ${product.stock} unit(s) available in vault.`, 'error');
            return;
        } else {
            cart[idx].qty = nextQty;
        }

        StorageAdapter.set(STORAGE_KEYS.CART, cart);
        Router.navigate('cart');
    }

    static removeItem(productId) {
        const cart = this.getItems().filter(i => i.id !== productId);
        StorageAdapter.set(STORAGE_KEYS.CART, cart);
        showToast('Item removed from shopping bag.');
        Router.navigate('cart');
    }

    static clear() {
        StorageAdapter.set(STORAGE_KEYS.CART, []);
        updateCartBadges();
    }
}
