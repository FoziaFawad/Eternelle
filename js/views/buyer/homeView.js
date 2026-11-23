class HomeView {
    static render() {
        const featured = ProductRepository.getPublicCatalog().filter(p => p.featured).slice(0, 6);
        const shops = ShopRepository.getVerified().slice(0, 2);

        return `
            ${renderNavbar()}
            <main class="flex-1 fade-in">
                <section class="relative bg-charcoal-900 overflow-hidden py-24 lg:py-32 border-b border-gold-500/20">
                    <div class="absolute inset-0 opacity-10 gold-grid-bg"></div>
                    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
                        <span class="text-gold-400 uppercase tracking-widest text-xs font-semibold px-4 py-1.5 rounded-full bg-gold-500/10 border border-gold-500/30 inline-block mb-6">
                            Multi-Vendor Artisan & Natural Gemstone Ecosystem
                        </span>
                        <h1 class="font-serif text-4xl sm:text-6xl lg:text-7xl font-bold tracking-tight text-white mb-6">
                            Discover Timeless <span class="text-transparent bg-clip-text bg-gradient-to-r from-gold-300 via-gold-400 to-gold-600">Masterpieces</span>
                        </h1>
                        <p class="max-w-2xl mx-auto text-gray-400 text-base sm:text-lg mb-10 leading-relaxed">
                            Acquire certified rare gemstones, 18K gold heirlooms, and Silver 925 artisan jewelry directly from verified independent boutiques and our Fawad Gems flagship hub.
                        </p>
                        <div class="flex flex-wrap justify-center gap-4">
                            <button type="button" onclick="FilterService.reset(); Router.navigate('catalog')" class="bg-gradient-to-r from-gold-500 to-gold-600 text-charcoal-900 font-bold px-8 py-4 rounded-xl hover:from-gold-400 hover:to-gold-500 transition shadow-xl shadow-gold-500/20 flex items-center gap-2">
                                <i class="fa-solid fa-gem"></i> Explore All Collections
                            </button>
                            <button type="button" onclick="Router.navigate('register')" class="bg-charcoal-800 border border-gold-500/40 text-gold-400 font-bold px-8 py-4 rounded-xl hover:bg-charcoal-700 transition flex items-center gap-2">
                                <i class="fa-solid fa-store"></i> Open a Vendor Shop
                            </button>
                        </div>
                    </div>
                </section>

                <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
                    <div class="bg-gradient-to-r from-charcoal-800 to-charcoal-900 border border-gold-500/30 rounded-3xl p-8 lg:p-12 relative overflow-hidden shadow-2xl">
                        <div class="absolute right-0 top-0 w-1/2 h-full opacity-10 gold-grid-bg"></div>
                        <div class="relative z-10 max-w-xl">
                            <div class="flex items-center gap-2 text-gold-400 text-xs font-bold uppercase tracking-widest mb-3">
                                <i class="fa-solid fa-crown"></i> Flagship Hub Spotlight
                            </div>
                            <h2 class="font-serif text-3xl lg:text-4xl font-bold text-white mb-4">Fawad Gems Master Artisans</h2>
                            <p class="text-gray-300 text-sm leading-relaxed mb-6">
                                Showcasing ethically sourced Swat Emeralds, Kashmir Sapphires, Badakhshan Lapis Lazuli, and precision Silver 925 & 18K Gold settings.
                            </p>
                            <button type="button" onclick="Router.navigate('shop-detail', { slug: 'fawad-gems' })" class="bg-gold-500 text-charcoal-900 font-bold px-6 py-3 rounded-xl hover:bg-gold-400 transition text-sm">
                                Enter Flagship Boutique &rarr;
                            </button>
                        </div>
                    </div>
                </section>

                <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    <div class="flex justify-between items-end mb-8">
                        <div>
                            <span class="text-gold-400 text-xs uppercase tracking-widest font-semibold block mb-1">Curated Across Ateliers</span>
                            <h2 class="font-serif text-3xl font-bold text-white">Featured Masterpieces</h2>
                        </div>
                        <button type="button" onclick="FilterService.reset(); Router.navigate('catalog')" class="text-sm font-semibold text-gold-400 hover:underline">
                            View Full Catalog &rarr;
                        </button>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
                        ${featured.map(p => renderProductCard(p)).join('')}
                    </div>
                </section>

                <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
                    <div class="flex justify-between items-end mb-8">
                        <div>
                            <span class="text-gold-400 text-xs uppercase tracking-widest font-semibold block mb-1">Verified Boutiques</span>
                            <h2 class="font-serif text-3xl font-bold text-white">Partner Ateliers</h2>
                        </div>
                        <button type="button" onclick="Router.navigate('shops')" class="text-sm font-semibold text-gold-400 hover:underline">
                            All Ateliers &rarr;
                        </button>
                    </div>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-8">
                        ${shops.map(s => renderShopCard(s)).join('')}
                    </div>
                </section>
            </main>
            ${renderFooter()}
        `;
    }
}
