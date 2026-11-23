class VendorOrdersView {
    static render() {
        const shop = VendorService.getActiveVendorShop();
        if (!shop) return renderVendorLayout('vendor-orders', '');
        const subOrders = OrderRepository.getSubOrdersByShop(shop.id);

        const content = `
            <div class="space-y-6">
                <h1 class="font-serif text-3xl font-bold text-white">Boutique Sub-Orders (${subOrders.length})</h1>
                <div class="space-y-4">
                    ${subOrders
                        .map(
                            so => `
                        <div class="bg-charcoal-800 border border-gray-800 rounded-2xl p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                            <div>
                                <div class="text-xs text-gold-400 font-bold">${so.id} (Parent: ${so.parentOrderId})</div>
                                <div class="font-bold text-white text-base mt-1">${so.buyerName} &bull; ${so.date}</div>
                                <div class="text-xs text-gray-300 mt-1">${so.items.map(i => `${i.title} ×${i.qty}`).join(', ')}</div>
                                <div class="text-xs text-gray-400 mt-2">Gross: $${so.grossAmount.toLocaleString()} &bull; Fee: -$${so.commissionFee.toLocaleString()} &bull; <strong class="text-emerald-400">Net: $${so.netPayout.toLocaleString()}</strong></div>
                            </div>
                            <div class="flex items-center gap-3">
                                <select onchange="OrderRepository.updateSubOrderStatus('${so.id}', this.value); showToast('Sub-order status updated.'); AppController.render();" class="bg-charcoal-900 border border-gray-700 rounded-xl px-3 py-2 text-xs text-gray-200">
                                    ${Object.values(ORDER_STATUS)
                                        .map(st => `<option value="${st}" ${so.status === st ? 'selected' : ''}>${st}</option>`)
                                        .join('')}
                                </select>
                            </div>
                        </div>
                    `
                        )
                        .join('')}
                </div>
            </div>
        `;

        return renderVendorLayout('vendor-orders', content);
    }
}
