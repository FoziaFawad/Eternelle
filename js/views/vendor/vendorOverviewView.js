class VendorOverviewView {
    static render() {
        const shop = VendorService.getActiveVendorShop();
        if (!shop) return renderVendorLayout('vendor-overview', '');

        const products = ProductRepository.getByShop(shop.id);
        const subOrders = OrderRepository.getSubOrdersByShop(shop.id);
        const netEarnings = subOrders.reduce((sum, o) => sum + o.netPayout, 0);

        const content = `
            <div class="space-y-8">
                <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                        <h1 class="font-serif text-3xl font-bold text-white">Atelier Performance</h1>
                        <p class="text-xs text-gray-400 mt-1">Net payouts reflect platform commission deductions.</p>
                    </div>
                    <button type="button" onclick="VendorProductsView.openCreateModal()" class="bg-gold-500 text-charcoal-900 font-bold px-5 py-3 rounded-xl text-sm hover:bg-gold-400 transition">
                        + Add New Masterpiece
                    </button>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-3 gap-6">
                    <div class="bg-charcoal-800 border border-gray-800 rounded-2xl p-6">
                        <span class="text-xs text-gray-400 uppercase font-semibold">Net Escrow Payouts</span>
                        <div class="text-3xl font-bold text-gold-400 mt-2">$${netEarnings.toLocaleString()}</div>
                    </div>
                    <div class="bg-charcoal-800 border border-gray-800 rounded-2xl p-6">
                        <span class="text-xs text-gray-400 uppercase font-semibold">Vault Listings</span>
                        <div class="text-3xl font-bold text-white mt-2">${products.length}</div>
                    </div>
                    <div class="bg-charcoal-800 border border-gray-800 rounded-2xl p-6">
                        <span class="text-xs text-gray-400 uppercase font-semibold">Sub-Orders Received</span>
                        <div class="text-3xl font-bold text-emerald-400 mt-2">${subOrders.length}</div>
                    </div>
                </div>

                <div class="bg-charcoal-800 border border-gray-800 rounded-3xl p-6">
                    <h3 class="font-serif text-xl font-bold text-white mb-4">Recent Boutique Sub-Orders</h3>
                    ${
                        subOrders.length === 0
                            ? `<p class="text-sm text-gray-400">No sub-orders assigned to your boutique yet.</p>`
                            : `<div class="space-y-3">
                                ${subOrders
                                    .slice(0, 5)
                                    .map(
                                        so => `
                                    <div class="bg-charcoal-900 border border-gray-700 rounded-2xl p-4 flex justify-between items-center">
                                        <div>
                                            <div class="font-bold text-white text-sm">${so.id} &bull; ${so.buyerName}</div>
                                            <div class="text-xs text-gray-400">${so.items.map(i => `${i.title} (×${i.qty})`).join(', ')}</div>
                                        </div>
                                        <div class="text-right">
                                            <div class="text-gold-400 font-bold text-sm">Net: $${so.netPayout.toLocaleString()}</div>
                                            <span class="text-[11px] text-emerald-400">${so.status}</span>
                                        </div>
                                    </div>
                                `
                                    )
                                    .join('')}
                               </div>`
                    }
                </div>
            </div>
        `;

        return renderVendorLayout('vendor-overview', content);
    }
}
