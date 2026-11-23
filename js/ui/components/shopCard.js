function renderShopCard(shop) {
    const itemCount = ProductRepository.getByShop(shop.id).filter(p => p.status === PRODUCT_STATUS.APPROVED).length;
    return `
        <div class="luxury-card rounded-3xl p-8 shadow-xl flex flex-col justify-between">
            <div>
                <div class="flex justify-between items-start gap-3 mb-4">
                    <div>
                        <span class="text-[11px] uppercase tracking-widest text-emerald-400 font-bold block mb-1">
                            <i class="fa-solid fa-circle-check mr-1"></i> Verified Atelier &bull; ${shop.origin || 'Global'}
                        </span>
                        <h3 class="font-serif text-2xl font-bold text-white">${shop.name}</h3>
                    </div>
                    <span class="bg-gold-500/10 border border-gold-500/30 text-gold-400 text-xs px-3 py-1 rounded-full font-semibold shrink-0">
                        ${shop.rating} ★
                    </span>
                </div>
                <p class="text-gray-300 text-sm leading-relaxed mb-6">${shop.description}</p>
            </div>
            <div class="space-y-4">
                <div class="flex justify-between text-xs text-gray-400 border-t border-gray-800 pt-4">
                    <span>${itemCount} Active Creations</span>
                    <span>${shop.sales}+ Verified Sales</span>
                </div>
                <button type="button" onclick="Router.navigate('shop-detail', { slug: '${shop.slug}' })" class="w-full bg-charcoal-900 border border-gray-700 hover:border-gold-500 text-gold-400 font-bold py-3 rounded-xl transition text-sm">
                    Enter Boutique Storefront &rarr;
                </button>
            </div>
        </div>
    `;
}
