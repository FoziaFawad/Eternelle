function renderAdminLayout(activeRoute, innerContent) {
    const pendingShops = ShopRepository.getAll().filter(s => s.status === SHOP_STATUS.PENDING_REVIEW).length;

    const navBtn = (route, icon, label, badge = 0) => {
        const active = activeRoute === route;
        return `<button type="button" onclick="Router.navigate('${route}')" class="w-full text-left px-4 py-3 rounded-xl text-sm font-medium flex items-center justify-between transition ${
            active ? 'bg-gold-500 text-charcoal-900 font-bold' : 'text-gray-300 hover:bg-charcoal-800 hover:text-gold-400'
        }">
            <span class="flex items-center gap-3"><i class="fa-solid ${icon} w-4"></i> ${label}</span>
            ${badge > 0 ? `<span class="bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">${badge}</span>` : ''}
        </button>`;
    };

    return `
        ${renderNavbar()}
        <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex-1 w-full fade-in">
            <div class="grid grid-cols-1 lg:grid-cols-4 gap-8">
                <aside class="bg-charcoal-800/70 border border-gold-500/20 rounded-3xl p-6 h-fit space-y-6">
                    <div>
                        <span class="text-[11px] uppercase tracking-widest text-red-400 font-bold"><i class="fa-solid fa-shield-halved mr-1"></i> Sovereign Control</span>
                        <h2 class="font-serif text-xl font-bold text-white mt-1">Marketplace Monitor</h2>
                    </div>

                    <nav class="space-y-1.5">
                        ${navBtn('admin-overview', 'fa-gauge-high', 'Command Overview')}
                        ${navBtn('admin-vendors', 'fa-store', 'Shop KYC & Approval', pendingShops)}
                        ${navBtn('admin-products', 'fa-gem', 'Product Moderation')}
                        ${navBtn('admin-users', 'fa-users', 'User Governance')}
                        ${navBtn('admin-orders', 'fa-truck-fast', 'Global Split-Orders')}
                        ${navBtn('admin-finance', 'fa-file-shield', 'Fees & Audit Log')}
                    </nav>
                </aside>

                <div class="lg:col-span-3">
                    ${innerContent}
                </div>
            </div>
        </main>
        ${renderFooter()}
    `;
}
