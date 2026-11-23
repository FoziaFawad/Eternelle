class ProductDetailView {
    static render(id) {
        const product = ProductRepository.getById(id) || ProductRepository.getPublicCatalog()[0];
        if (!product) return HomeView.render();

        return `
            ${renderNavbar()}
            <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 flex-1 w-full fade-in">
                <button type="button" onclick="Router.navigate('catalog')" class="text-xs text-gray-400 hover:text-gold-400 mb-6 inline-flex items-center gap-2">
                    <i class="fa-solid fa-arrow-left"></i> Back to Collection
                </button>
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
                    <div class="bg-charcoal-800 rounded-3xl overflow-hidden border border-gray-800 shadow-2xl relative">
                        <img src="${product.image}" alt="${product.title}" class="w-full h-[460px] object-cover">
                        <span class="absolute top-4 left-4 bg-charcoal-900/90 border border-gold-500/30 text-gold-400 px-3.5 py-1.5 rounded-full text-xs font-semibold">
                            ${product.metal}
                        </span>
                    </div>
                    <div class="space-y-6">
                        <div>
                            <button type="button" onclick="Router.navigate('shop-detail', { slug: '${product.shopSlug}' })" class="text-xs text-gold-400 uppercase tracking-widest font-bold hover:underline">
                                <i class="fa-solid fa-crown mr-1"></i> ${product.shopName}
                            </button>
                            <h1 class="font-serif text-3xl sm:text-4xl font-bold text-white mt-2">${product.title}</h1>
                        </div>
                        <div class="text-3xl font-bold text-gold-400">$${product.price.toLocaleString()}</div>
                        <p class="text-gray-300 text-sm leading-relaxed">${product.description}</p>
                        
                        <div class="border-t border-b border-gray-800 py-5 space-y-3 text-sm">
                            <div class="flex justify-between">
                                <span class="text-gray-400">Category</span>
                                <span class="font-semibold text-white">${product.category}</span>
                            </div>
                            <div class="flex justify-between">
                                <span class="text-gray-400">Gemstone Carat</span>
                                <span class="font-semibold text-white bg-charcoal-800 px-3 py-1 rounded-lg border border-gray-700">${product.carat}</span>
                            </div>
                            <div class="flex justify-between">
                                <span class="text-gray-400">Vault Availability</span>
                                <span class="font-semibold ${product.stock > 0 ? 'text-emerald-400' : 'text-red-400'}">
                                    ${product.stock > 0 ? `In Stock (${product.stock} available)` : 'Sold Out'}
                                </span>
                            </div>
                        </div>

                        <div class="flex flex-col sm:flex-row gap-4">
                            <button type="button" ${product.stock <= 0 ? 'disabled' : ''} onclick="CartService.addItem('${product.id}')" class="flex-1 bg-gradient-to-r from-gold-500 to-gold-600 text-charcoal-900 font-bold py-4 rounded-xl hover:from-gold-400 hover:to-gold-500 transition shadow-lg shadow-gold-500/20 flex items-center justify-center gap-2">
                                <i class="fa-solid fa-bag-shopping"></i> Add to Shopping Bag
                            </button>
                            <button type="button" onclick="openBespokeModal()" class="bg-charcoal-800 border border-gray-700 hover:border-gold-500 text-gray-200 font-bold px-6 py-4 rounded-xl transition text-sm">
                                Bespoke Inquiry
                            </button>
                        </div>
                    </div>
                </div>
            </main>
            ${renderFooter()}
        `;
    }
}
