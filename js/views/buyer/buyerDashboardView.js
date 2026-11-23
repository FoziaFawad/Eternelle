class BuyerDashboardView {
    static render() {
        const session = AuthService.getCurrentSession();
        const orders = session.user
            ? OrderRepository.getOrdersByBuyer(session.user.id)
            : OrderRepository.getAllOrders();
        const allSubOrders = OrderRepository.getAllSubOrders();

        return `
            ${renderNavbar()}
            <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 flex-1 w-full fade-in">
                <div class="bg-charcoal-800 border border-gray-800 rounded-3xl p-8 mb-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div>
                        <h1 class="font-serif text-3xl font-bold text-white">${session.user ? session.user.name : 'Collector Dashboard'}</h1>
                        <p class="text-gray-400 text-sm mt-1">${session.user ? session.user.email : 'Guest Session'}</p>
                    </div>
                    <span class="bg-gold-500/10 border border-gold-500/30 text-gold-400 text-xs px-4 py-2 rounded-full font-bold">Verified Collector</span>
                </div>

                <h2 class="font-serif text-2xl font-bold text-white mb-6">Acquisition & Sub-Order Tracking (${orders.length})</h2>
                <div class="space-y-6">
                    ${orders
                        .map(o => {
                            const subs = allSubOrders.filter(s => s.parentOrderId === o.id);
                            return `
                            <div class="bg-charcoal-800 border border-gray-800 rounded-3xl p-6 space-y-4">
                                <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-gray-700 pb-4">
                                    <div>
                                        <span class="font-bold text-white text-lg">${o.id}</span>
                                        <span class="text-xs text-gray-400 ml-3">Placed ${o.date} &bull; ${o.shippingAddress || ''}</span>
                                    </div>
                                    <span class="text-gold-400 font-bold text-lg">$${o.total.toLocaleString()}</span>
                                </div>
                                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    ${subs
                                        .map(
                                            sub => `
                                        <div class="bg-charcoal-900 border border-gray-700 rounded-2xl p-4 flex justify-between items-center">
                                            <div>
                                                <div class="text-xs text-gold-400 font-bold uppercase">${sub.shopName} (${sub.id})</div>
                                                <div class="text-sm text-gray-200 mt-1">${sub.items.map(i => `${i.title} ×${i.qty}`).join(', ')}</div>
                                            </div>
                                            <span class="status-pill bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">${sub.status}</span>
                                        </div>
                                    `
                                        )
                                        .join('')}
                                </div>
                            </div>
                        `;
                        })
                        .join('')}
                </div>
            </main>
            ${renderFooter()}
        `;
    }
}
