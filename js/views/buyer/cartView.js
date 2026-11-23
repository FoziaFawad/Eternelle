class CartView {
    static render() {
        const groupedShops = CartService.getGroupedByShop();
        const subtotal = CartService.getSubtotal();

        return `
            ${renderNavbar()}
            <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 flex-1 w-full fade-in">
                <h1 class="font-serif text-3xl font-bold text-white mb-2">Multi-Vendor Shopping Bag</h1>
                <p class="text-xs text-gray-400 mb-8">Items from separate ateliers are automatically split into dedicated insured shipments at checkout.</p>

                ${
                    groupedShops.length === 0
                        ? `<div class="text-center py-20 bg-charcoal-800/30 border border-gray-800 rounded-3xl">
                            <i class="fa-solid fa-bag-shopping text-4xl text-gray-600 mb-4"></i>
                            <h3 class="text-lg font-bold text-gray-300 mb-2">Your shopping bag is empty</h3>
                            <button type="button" onclick="Router.navigate('catalog')" class="mt-4 bg-gold-500 text-charcoal-900 px-6 py-3 rounded-xl font-bold text-sm">Explore Collection</button>
                           </div>`
                        : `<div class="grid grid-cols-1 lg:grid-cols-3 gap-10">
                            <div class="lg:col-span-2 space-y-6">
                                ${groupedShops
                                    .map(
                                        group => `
                                    <div class="bg-charcoal-800/70 border border-gray-800 rounded-3xl p-6 space-y-4">
                                        <div class="flex justify-between items-center border-b border-gray-700 pb-3">
                                            <span class="text-xs font-bold uppercase tracking-wider text-gold-400">
                                                <i class="fa-solid fa-store mr-1.5"></i> Atelier Shipment: ${group.shopName}
                                            </span>
                                            <span class="text-xs text-gray-400">Subtotal: $${group.subtotal.toLocaleString()}</span>
                                        </div>
                                        ${group.items
                                            .map(
                                                item => `
                                            <div class="flex flex-col sm:flex-row items-start sm:items-center gap-4 pt-2">
                                                <img src="${item.image}" alt="${item.title}" class="w-20 h-20 object-cover rounded-xl border border-gray-700">
                                                <div class="flex-1">
                                                    <h4 class="font-bold text-white text-sm">${item.title}</h4>
                                                    <div class="text-xs text-gray-400 mt-1">${item.metal} | ${item.carat}</div>
                                                    <div class="text-gold-400 font-bold text-sm mt-1">$${item.price.toLocaleString()}</div>
                                                </div>
                                                <div class="flex items-center gap-3 self-end sm:self-center">
                                                    <button type="button" onclick="CartService.updateQty('${item.id}', -1)" class="w-8 h-8 rounded-lg bg-charcoal-900 border border-gray-700 text-gray-300 hover:border-gold-500">-</button>
                                                    <span class="text-sm font-semibold w-5 text-center">${item.qty}</span>
                                                    <button type="button" onclick="CartService.updateQty('${item.id}', 1)" class="w-8 h-8 rounded-lg bg-charcoal-900 border border-gray-700 text-gray-300 hover:border-gold-500">+</button>
                                                    <button type="button" onclick="CartService.removeItem('${item.id}')" class="text-red-400 hover:text-red-300 ml-2"><i class="fa-solid fa-trash"></i></button>
                                                </div>
                                            </div>
                                        `
                                            )
                                            .join('')}
                                    </div>
                                `
                                    )
                                    .join('')}
                            </div>

                            <div class="bg-charcoal-800 border border-gray-800 rounded-3xl p-6 h-fit space-y-5">
                                <h3 class="font-bold text-lg text-white border-b border-gray-700 pb-4">Escrow Order Summary</h3>
                                <div class="flex justify-between text-sm text-gray-300">
                                    <span>Atelier Shipments</span>
                                    <span class="font-semibold text-white">${groupedShops.length} Boutique(s)</span>
                                </div>
                                <div class="flex justify-between text-sm text-gray-300">
                                    <span>Merchandise Subtotal</span>
                                    <span class="font-bold text-white">$${subtotal.toLocaleString()}</span>
                                </div>
                                <div class="flex justify-between text-sm text-gray-300">
                                    <span>Armored Insured Courier</span>
                                    <span class="text-emerald-400 font-semibold">Complimentary</span>
                                </div>
                                <div class="border-t border-gray-700 pt-4 flex justify-between text-base font-bold text-white">
                                    <span>Total Escrow Hold</span>
                                    <span class="text-gold-400">$${subtotal.toLocaleString()}</span>
                                </div>
                                <button type="button" onclick="Router.navigate('checkout')" class="w-full bg-gradient-to-r from-gold-500 to-gold-600 text-charcoal-900 font-bold py-4 rounded-xl hover:from-gold-400 hover:to-gold-500 transition shadow-lg shadow-gold-500/20 text-sm">
                                    Proceed to Split-Order Checkout &rarr;
                                </button>
                            </div>
                           </div>`
                }
            </main>
            ${renderFooter()}
        `;
    }
}
