function renderProductCard(p) {
    const outOfStock = p.stock <= 0;
    return `
        <div class="luxury-card rounded-3xl overflow-hidden shadow-xl group flex flex-col justify-between">
            <div>
                <div onclick="Router.navigate('jewelry-detail', { id: '${p.id}' })" class="cursor-pointer relative overflow-hidden aspect-square bg-charcoal-900">
                    <img src="${p.image}" alt="${p.title}" class="w-full h-full object-cover group-hover:scale-105 transition duration-500">
                    <span class="absolute top-3 left-3 bg-charcoal-900/90 border border-gold-500/30 text-gold-400 text-xs px-3 py-1 rounded-full font-semibold">
                        ${p.metal}
                    </span>
                    <span class="absolute bottom-3 right-3 bg-charcoal-900/90 text-gray-300 text-[11px] px-2.5 py-1 rounded-lg border border-gray-700">
                        ${p.carat}
                    </span>
                </div>
                <div class="p-6">
                    <button type="button" onclick="Router.navigate('shop-detail', { slug: '${p.shopSlug}' })" class="text-xs text-gold-400 uppercase tracking-widest font-bold hover:underline">
                        <i class="fa-solid fa-store text-[10px] mr-1"></i>${p.shopName}
                    </button>
                    <h3 onclick="Router.navigate('jewelry-detail', { id: '${p.id}' })" class="cursor-pointer font-serif text-lg font-bold text-white mt-1 mb-2 line-clamp-1 hover:text-gold-300 transition">
                        ${p.title}
                    </h3>
                    <div class="flex items-center justify-between">
                        <span class="text-gold-400 font-bold text-lg">$${p.price.toLocaleString()}</span>
                        <span class="text-xs ${outOfStock ? 'text-red-400' : 'text-gray-400'}">${outOfStock ? 'Sold Out' : `${p.stock} left`}</span>
                    </div>
                </div>
            </div>
            <div class="px-6 pb-6 pt-0 flex items-center gap-3">
                <button type="button" onclick="Router.navigate('jewelry-detail', { id: '${p.id}' })" class="flex-1 bg-charcoal-900 border border-gray-700 hover:border-gold-500 text-gray-200 font-bold py-2.5 rounded-xl transition text-xs">
                    Inspect Piece
                </button>
                <button type="button" ${outOfStock ? 'disabled' : ''} onclick="CartService.addItem('${p.id}')" title="Add to Bag" class="${outOfStock ? 'bg-gray-700 text-gray-400 cursor-not-allowed' : 'bg-gold-500 text-charcoal-900 hover:bg-gold-400'} px-4 py-2.5 rounded-xl transition font-bold text-xs">
                    <i class="fa-solid fa-bag-shopping"></i>
                </button>
            </div>
        </div>
    `;
}
