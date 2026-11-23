function renderVendorLayout(activeTab, innerContent) {
    const shop = VendorService.getActiveVendorShop();
    if (!shop) {
        return `
            ${renderNavbar()}
            <main class="max-w-3xl mx-auto px-4 py-20 text-center flex-1">
                <h2 class="font-serif text-2xl font-bold text-white mb-2">No Vendor Atelier Linked</h2>
                <p class="text-sm text-gray-400 mb-6">Sign in with a Vendor account or register a new boutique.</p>
                <button type="button" onclick="Router.navigate('register')" class="bg-gold-500 text-charcoal-900 font-bold px-6 py-3 rounded-xl text-sm">Register Vendor Shop</button>
            </main>
            ${renderFooter()}
        `;
    }

    const navBtn = (route, icon, label) => {
        const active = activeTab === route;
        return `<button type="button" onclick="Router.navigate('${route}')" class="w-full text-left px-4 py-3 rounded-xl text-sm font-medium flex items-center gap-3 transition ${
            active ? 'bg-gold-500 text-charcoal-900 font-bold' : 'text-gray-300 hover:bg-charcoal-800 hover:text-gold-400'
        }">
            <i class="fa-solid ${icon} w-4"></i> ${label}
        </button>`;
    };

    return `
        ${renderNavbar()}
        <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex-1 w-full fade-in">
            ${
                shop.status !== SHOP_STATUS.VERIFIED
                    ? `<div class="mb-6 bg-amber-950/60 border border-amber-500/40 text-amber-200 px-6 py-4 rounded-2xl text-sm flex items-center justify-between gap-4">
                        <div><i class="fa-solid fa-clock mr-2 text-amber-400"></i> <strong>KYC Verification Status: ${shop.status}</strong> — Your shop is hidden from public buyers until approved by Admin Governance.</div>
                       </div>`
                    : ''
            }

            <div class="grid grid-cols-1 lg:grid-cols-4 gap-8">
                <aside class="bg-charcoal-800/70 border border-gray-800 rounded-3xl p-6 h-fit space-y-6">
                    <div>
                        <span class="text-[11px] uppercase tracking-widest text-gold-400 font-bold">Seller Studio</span>
                        <h2 class="font-serif text-xl font-bold text-white mt-1">${shop.name}</h2>
                        <span class="inline-block mt-2 status-pill ${
                            shop.status === SHOP_STATUS.VERIFIED
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                                : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                        }">${shop.status}</span>
                    </div>

                    <nav class="space-y-1.5">
                        ${navBtn('vendor-overview', 'fa-chart-line', 'Overview & Payouts')}
                        ${navBtn('vendor-products', 'fa-gem', 'Catalog & Vault')}
                        ${navBtn('vendor-orders', 'fa-box-open', 'Sub-Orders')}
                        ${navBtn('vendor-settings', 'fa-sliders', 'Boutique Settings')}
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
