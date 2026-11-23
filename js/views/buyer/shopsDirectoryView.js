class ShopsDirectoryView {
    static render() {
        const shops = ShopRepository.getVerified();
        return `
            ${renderNavbar()}
            <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 flex-1 w-full fade-in">
                <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
                    <div>
                        <h1 class="font-serif text-3xl font-bold text-white">Verified Ateliers & Boutiques</h1>
                        <p class="text-gray-400 text-sm mt-1">Every boutique is KYC-verified by Sovereign Governance for gemstone authenticity.</p>
                    </div>
                    <button type="button" onclick="Router.navigate('register')" class="bg-gold-500 text-charcoal-900 font-bold px-5 py-2.5 rounded-xl text-sm hover:bg-gold-400 transition">
                        + Register Your Shop
                    </button>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-8">
                    ${shops.map(s => renderShopCard(s)).join('')}
                </div>
            </main>
            ${renderFooter()}
        `;
    }
}
