function renderFooter() {
    return `
        <footer class="bg-charcoal-950 border-t border-gray-800 text-gray-400 py-12 mt-auto">
            <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
                <div>
                    <div class="flex items-center gap-3 mb-4">
                        <div class="w-8 h-8 rounded-full bg-gold-500 flex items-center justify-center text-charcoal-900">
                            <i class="fa-solid fa-gem"></i>
                        </div>
                        <span class="font-serif text-lg tracking-wider text-gold-400 font-bold">ÉTERNELLE GEMS</span>
                    </div>
                    <p class="text-xs text-gray-400 leading-relaxed">Multi-vendor artisan jewelry & natural gemstone ecosystem connecting verified ateliers directly with global collectors.</p>
                </div>

                <div>
                    <h4 class="text-sm font-bold text-gray-200 uppercase tracking-wider mb-4">For Vendors & Artisans</h4>
                    <ul class="space-y-2 text-sm">
                        <li><button type="button" onclick="Router.navigate('register')" class="text-gold-400 hover:underline">Register Your Atelier</button></li>
                        <li><button type="button" onclick="Router.navigate('shops')" class="hover:text-gold-400">Verified Boutique Directory</button></li>
                        <li><button type="button" onclick="Router.navigate('shop-detail', { slug: 'fawad-gems' })" class="hover:text-gold-400">Fawad Gems Flagship</button></li>
                    </ul>
                </div>

                <div>
                    <h4 class="text-sm font-bold text-gray-200 uppercase tracking-wider mb-4">Buyer Protection</h4>
                    <ul class="space-y-2 text-sm">
                        <li><button type="button" onclick="openEscrowInfoModal()" class="hover:text-gold-400">Escrow & Split-Order Protection</button></li>
                        <li><button type="button" onclick="openCertInfoModal()" class="hover:text-gold-400">GIA & Hallmark Verification</button></li>
                        <li><button type="button" onclick="openBespokeModal()" class="hover:text-gold-400">Bespoke Commission Inquiry</button></li>
                    </ul>
                </div>

                <div>
                    <h4 class="text-sm font-bold text-gray-200 uppercase tracking-wider mb-4">Private Viewings</h4>
                    <p class="text-xs text-gray-400 mb-3">Receive early access to newly verified Swat Emerald and Kashmir Sapphire drops.</p>
                    <form onsubmit="event.preventDefault(); this.reset(); showToast('Subscribed to private collector viewings!');" class="flex gap-2">
                        <input type="email" required placeholder="Collector email" class="bg-charcoal-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-200 focus:outline-none focus:border-gold-500 w-full">
                        <button type="submit" class="bg-gold-500 text-charcoal-900 px-4 py-2 rounded-lg text-sm font-bold hover:bg-gold-400 transition">Join</button>
                    </form>
                </div>
            </div>
            <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-gray-900 pt-6 text-center text-xs text-gray-500">
                &copy; 2026 Éternelle Gems Multi-Vendor Marketplace. All rights reserved.
            </div>
        </footer>
    `;
}

function openEscrowInfoModal() {
    ModalService.open(`
        <div class="space-y-4">
            <h3 class="font-serif text-2xl font-bold text-white">Multi-Vendor Escrow Protection</h3>
            <p class="text-sm text-gray-300 leading-relaxed">When you purchase from multiple boutiques in a single checkout, Éternelle Gems automatically splits your order per atelier and holds funds in escrow until insured courier delivery is confirmed.</p>
            <button type="button" onclick="ModalService.close()" class="w-full bg-gold-500 text-charcoal-900 font-bold py-3 rounded-xl text-sm">Close</button>
        </div>
    `);
}

function openCertInfoModal() {
    ModalService.open(`
        <div class="space-y-4">
            <h3 class="font-serif text-2xl font-bold text-white">Hallmark & Gemological Standards</h3>
            <p class="text-sm text-gray-300 leading-relaxed">Every vendor shop undergoes strict KYC and hallmark verification by Sovereign Governance before listings go live. Precious metals carry stamped 18K or Silver 925 hallmarks.</p>
            <button type="button" onclick="ModalService.close()" class="w-full bg-gold-500 text-charcoal-900 font-bold py-3 rounded-xl text-sm">Close</button>
        </div>
    `);
}

function openBespokeModal() {
    ModalService.open(`
        <div class="space-y-4">
            <h3 class="font-serif text-2xl font-bold text-white">Bespoke Commission Inquiry</h3>
            <form onsubmit="event.preventDefault(); ModalService.close(); showToast('Bespoke inquiry routed to master artisans.');" class="space-y-4 pt-2">
                <input type="text" required placeholder="Your Name" class="w-full bg-charcoal-900 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-200 focus:border-gold-500 focus:outline-none">
                <input type="email" required placeholder="Email Address" class="w-full bg-charcoal-900 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-200 focus:border-gold-500 focus:outline-none">
                <textarea rows="3" required placeholder="Specify stone, carat weight, and preferred metal (18K Gold / Silver 925 / Platinum)..." class="w-full bg-charcoal-900 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-200 focus:border-gold-500 focus:outline-none"></textarea>
                <button type="submit" class="w-full bg-gold-500 text-charcoal-900 font-bold py-3 rounded-xl text-sm">Submit Inquiry</button>
            </form>
        </div>
    `);
}
