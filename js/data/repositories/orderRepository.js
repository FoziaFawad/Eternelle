class OrderRepository {
    static getAllOrders() {
        return StorageAdapter.get(STORAGE_KEYS.ORDERS, []);
    }

    static getAllSubOrders() {
        return StorageAdapter.get(STORAGE_KEYS.SUB_ORDERS, []);
    }

    static getOrdersByBuyer(buyerId) {
        return this.getAllOrders().filter(o => o.buyerId === buyerId);
    }

    static getSubOrdersByShop(shopId) {
        return this.getAllSubOrders().filter(so => so.shopId === shopId);
    }

    static createSplitOrder(parentOrder, subOrders) {
        const orders = this.getAllOrders();
        orders.unshift(parentOrder);
        StorageAdapter.set(STORAGE_KEYS.ORDERS, orders);

        const existingSubOrders = this.getAllSubOrders();
        StorageAdapter.set(STORAGE_KEYS.SUB_ORDERS, [...subOrders, ...existingSubOrders]);
    }

    static updateSubOrderStatus(subOrderId, newStatus) {
        const subs = this.getAllSubOrders();
        const target = subs.find(s => s.id === subOrderId);
        if (target) {
            target.status = newStatus;
            StorageAdapter.set(STORAGE_KEYS.SUB_ORDERS, subs);
        }
    }
}
