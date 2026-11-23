class CheckoutService {
    static processSplitCheckout(shippingDetails) {
        const groupedShops = CartService.getGroupedByShop();
        if (groupedShops.length === 0) return null;

        const session = AuthService.getCurrentSession();
        const buyerId = session.user?.id || 'guest';
        const buyerName = session.user?.name || shippingDetails.fullName || 'Guest Collector';
        const fees = StorageAdapter.get(STORAGE_KEYS.FEES, { commissionRate: 8.5 });
        const rate = (fees.commissionRate || 8.5) / 100;

        const parentOrderId = 'ORD-' + Math.floor(1000 + Math.random() * 9000);
        const date = new Date().toISOString().split('T')[0];

        let grandTotal = 0;
        let totalCommission = 0;
        const subOrders = [];

        for (const group of groupedShops) {
            const commissionFee = Math.round(group.subtotal * rate * 100) / 100;
            const netPayout = Math.round((group.subtotal - commissionFee) * 100) / 100;
            grandTotal += group.subtotal;
            totalCommission += commissionFee;

            subOrders.push({
                id: 'SUB-' + Math.floor(1000 + Math.random() * 9000),
                parentOrderId,
                shopId: group.shopId,
                shopName: group.shopName,
                buyerName,
                grossAmount: group.subtotal,
                commissionFee,
                netPayout,
                status: ORDER_STATUS.PROCESSING,
                date,
                items: group.items.map(i => ({
                    productId: i.id,
                    title: i.title,
                    qty: i.qty,
                    price: i.price
                }))
            });

            // Deduct stock and increment shop sales
            for (const item of group.items) {
                const prod = ProductRepository.getById(item.id);
                if (prod) {
                    prod.stock = Math.max(0, prod.stock - item.qty);
                    ProductRepository.save(prod);
                }
            }
            const shop = ShopRepository.getById(group.shopId);
            if (shop) {
                shop.sales = (shop.sales || 0) + group.items.reduce((a, b) => a + b.qty, 0);
                ShopRepository.save(shop);
            }
        }

        const parentOrder = {
            id: parentOrderId,
            buyerId,
            buyerName,
            total: grandTotal,
            commissionTotal: Math.round(totalCommission * 100) / 100,
            status: ORDER_STATUS.PROCESSING,
            date,
            shippingAddress: `${shippingDetails.address}, ${shippingDetails.city} ${shippingDetails.postalCode}`
        };

        OrderRepository.createSplitOrder(parentOrder, subOrders);
        CartService.clear();
        return parentOrder;
    }
}
