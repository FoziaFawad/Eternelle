class AdminOrdersView {
    static render() {
        const subOrders = OrderRepository.getAllSubOrders();

        const content = `
            <div class="space-y-6">
                <h1 class="font-serif text-3xl font-bold text-white">Global Split-Order & Escrow Monitor (${subOrders.length})</h1>
                <div class="space-y-4">
                    ${subOrders
                        .map(
                            so => `
                        <div class="bg-charcoal-800 border border-gray-800 rounded-2xl p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                            <div>
                                <div class="text-xs text-gold-400 font-bold">${so.id} &rarr; ${so.shopName}</div>
                                <div class="text-sm font-bold text-white mt-0.5">Buyer: ${so.buyerName} &bull; Parent Order: ${so.parentOrderId}</div>
                                <div class="text-xs text-gray-400 mt-1">Gross: $${so.grossAmount.toLocaleString()} | Platform Fee: $${so.commissionFee.toLocaleString()} | Vendor Net: $${so.netPayout.toLocaleString()}</div>
                            </div>
                            <span class="status-pill bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">${so.status}</span>
                        </div>
                    `
                        )
                        .join('')}
                </div>
            </div>
        `;

        return renderAdminLayout('admin-orders', content);
    }
}
