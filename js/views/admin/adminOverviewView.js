class AdminOverviewView {
    static render() {
        const orders = OrderRepository.getAllOrders();
        const gmv = orders.reduce((s, o) => s + o.total, 0);
        const commissionEarned = orders.reduce((s, o) => s + (o.commissionTotal || 0), 0);
        const shops = ShopRepository.getAll();
        const products = ProductRepository.getAll();
        const logs = AuditRepository.getAll().slice(0, 5);

        const content = `
            <div class="space-y-8">
                <div>
                    <h1 class="font-serif text-3xl font-bold text-white">Sovereign Command Overview</h1>
                    <p class="text-xs text-gray-400 mt-1">Real-time platform GMV, commission ledger, vendor KYC status, and security audit stream.</p>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    <div class="bg-charcoal-800 border border-gray-800 rounded-2xl p-5">
                        <span class="text-[11px] text-gray-400 uppercase font-semibold">Total GMV</span>
                        <div class="text-2xl font-bold text-white mt-1">$${gmv.toLocaleString()}</div>
                    </div>
                    <div class="bg-charcoal-800 border border-gray-800 rounded-2xl p-5">
                        <span class="text-[11px] text-gray-400 uppercase font-semibold">Net Platform Fees</span>
                        <div class="text-2xl font-bold text-gold-400 mt-1">$${commissionEarned.toLocaleString()}</div>
                    </div>
                    <div class="bg-charcoal-800 border border-gray-800 rounded-2xl p-5">
                        <span class="text-[11px] text-gray-400 uppercase font-semibold">Registered Shops</span>
                        <div class="text-2xl font-bold text-emerald-400 mt-1">${shops.length}</div>
                    </div>
                    <div class="bg-charcoal-800 border border-gray-800 rounded-2xl p-5">
                        <span class="text-[11px] text-gray-400 uppercase font-semibold">Total Listings</span>
                        <div class="text-2xl font-bold text-white mt-1">${products.length}</div>
                    </div>
                </div>

                <div class="bg-charcoal-800 border border-gray-800 rounded-3xl p-6">
                    <div class="flex justify-between items-center mb-4">
                        <h3 class="font-serif text-xl font-bold text-white">Live Governance Audit Trail</h3>
                        <button type="button" onclick="Router.navigate('admin-finance')" class="text-xs text-gold-400 hover:underline">Full Audit Ledger &rarr;</button>
                    </div>
                    <div class="space-y-3">
                        ${logs
                            .map(
                                l => `
                            <div class="bg-charcoal-900 border border-gray-700 rounded-2xl p-3.5 flex flex-col sm:flex-row justify-between gap-2 text-xs">
                                <div>
                                    <span class="font-bold text-gold-400">[${l.action}]</span>
                                    <span class="text-white font-semibold ml-1">${l.target}</span>
                                    <p class="text-gray-400 mt-0.5">${l.details}</p>
                                </div>
                                <span class="text-gray-500 shrink-0">${l.timestamp}</span>
                            </div>
                        `
                            )
                            .join('')}
                    </div>
                </div>
            </div>
        `;

        return renderAdminLayout('admin-overview', content);
    }
}
