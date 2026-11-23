class ShopStorefrontView {
    static render(slug) {
        const shop = ShopRepository.getBySlug(slug) || ShopRepository.getVerified()[0];
        const products = ProductRepository.getByShop(shop.id).filter(p => p.status === PRODUCT_STATUS.APPROVED);

        return `
            ${renderNavbar()}
            <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 flex-1 w-full fade-in">
                <div class="bg-gradient-to-r from-charcoal-800 to-charcoal-900 border border-gold-500/30 rounded-3xl p-8 lg:p-12 mb-12 shadow-2xl">
                    <div class="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                        <div>
                            <div class="flex items-center gap-2 text-emerald-400 text-xs font-bold uppercase tracking-widest mb-2">
                                <i class="fa-solid fa-circle-check"></i> ${shop.status} Boutique &bull; ${shop.origin || 'Global'}
                            </div>
                            <h1 class="font-serif text-4xl font-bold text-white mb-3">${shop.name}</h1>
                            <p class="text-gray-300 text-sm max-w-2xl leading-relaxed">${shop.description}</p>
                        </div>
                        <div class="bg-charcoal-900/90 border border-gray-700 rounded-2xl p-6 text-center shrink-0">
                            <div class="text-2xl font-bold text-gold-400">${shop.rating} <i class="fa-solid fa-star text-xs"></i></div>
                            <div class="text-xs text-gray-400 mt-1">${shop.sales}+ Verified Sales</div>
                        </div>
                    </div>
                </div>

                <h2 class="font-serif text-2xl font-bold text-white mb-6">Boutique Creations (${products.length})</h2>
                ${
                    products.length === 0
                        ? `<div class="text-center py-16 bg-charcoal-800/30 border border-gray-800 rounded-3xl text-gray-400">This boutique has no active approved listings yet.</div>`
                        : `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
                            ${products.map(p => renderProductCard(p)).join('')}
                           </div>`
                }
            </main>
            ${renderFooter()}
        `;
    }
}
