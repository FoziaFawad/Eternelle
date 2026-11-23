class AdminVendorsView {
    static render() {
        const shops = ShopRepository.getAll();

        const content = `
            <div class="space-y-6">
                <div>
                    <h1 class="font-serif text-3xl font-bold text-white">Vendor KYC & Storefront Governance</h1>
                    <p class="text-xs text-gray-400 mt-1">Approve newly registered vendor shops or suspend non-compliant boutiques.</p>
                </div>

                <div class="space-y-4">
                    ${shops
                        .map(
                            s => `
                        <div class="bg-charcoal-800 border border-gray-800 rounded-2xl p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                            <div>
                                <div class="flex items-center gap-3">
                                    <h3 class="font-serif text-xl font-bold text-white">${s.name}</h3>
                                    <span class="status-pill ${
                                        s.status === SHOP_STATUS.VERIFIED
                                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                                            : s.status === SHOP_STATUS.PENDING_REVIEW
                                            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                                            : 'bg-red-500/10 text-red-400 border border-red-500/30'
                                    }">${s.status}</span>
                                </div>
                                <p class="text-xs text-gray-400 mt-1">Origin: ${s.origin || 'N/A'} &bull; Sales: ${s.sales}</p>
                                <p class="text-sm text-gray-300 mt-2">${s.description}</p>
                            </div>
                            <div class="flex gap-2 shrink-0">
                                ${
                                    s.status !== SHOP_STATUS.VERIFIED
                                        ? `<button type="button" onclick="AdminService.verifyShop('${s.id}'); showToast('Boutique verified & live!'); AppController.render();" class="bg-emerald-500 text-charcoal-900 font-bold px-4 py-2 rounded-xl text-xs hover:bg-emerald-400">
                                            Approve & Verify
                                           </button>`
                                        : ''
                                }
                                ${
                                    s.status !== SHOP_STATUS.SUSPENDED
                                        ? `<button type="button" onclick="AdminService.suspendShop('${s.id}'); showToast('Boutique suspended.', 'error'); AppController.render();" class="bg-red-950 border border-red-500/40 text-red-300 font-bold px-4 py-2 rounded-xl text-xs hover:bg-red-900">
                                            Suspend
                                           </button>`
                                        : ''
                                }
                            </div>
                        </div>
                    `
                        )
                        .join('')}
                </div>
            </div>
        `;

        return renderAdminLayout('admin-vendors', content);
    }
}
