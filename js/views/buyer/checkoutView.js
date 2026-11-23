class CheckoutView {
    static render() {
        const subtotal = CartService.getSubtotal();
        const groups = CartService.getGroupedByShop();

        return `
            ${renderNavbar()}
            <main class="max-w-3xl mx-auto px-4 py-12 flex-1 w-full fade-in">
                <div class="bg-charcoal-800 border border-gray-800 rounded-3xl p-8 space-y-6 shadow-2xl">
                    <div class="flex justify-between items-center border-b border-gray-700 pb-4">
                        <div>
                            <h1 class="font-serif text-3xl font-bold text-white">Secure Escrow Checkout</h1>
                            <p class="text-xs text-gray-400 mt-1">Splitting into ${groups.length} independent vendor sub-order(s)</p>
                        </div>
                        <span class="text-gold-400 font-bold text-xl">$${subtotal.toLocaleString()}</span>
                    </div>

                    <form onsubmit="event.preventDefault(); CheckoutView.handleCheckout(this);" class="space-y-5">
                        <div>
                            <label class="block text-xs uppercase tracking-wider text-gray-400 mb-2 font-medium">Recipient Full Name</label>
                            <input type="text" name="fullName" required value="${AuthService.getCurrentSession().user?.name || ''}" placeholder="Aurelia Collector" class="w-full bg-charcoal-900 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-200 focus:outline-none focus:border-gold-500">
                        </div>
                        <div>
                            <label class="block text-xs uppercase tracking-wider text-gray-400 mb-2 font-medium">Insured Delivery Address</label>
                            <input type="text" name="address" required placeholder="Clifton Block 4, Marine Promenade" class="w-full bg-charcoal-900 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-200 focus:outline-none focus:border-gold-500">
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-xs uppercase tracking-wider text-gray-400 mb-2 font-medium">City</label>
                                <input type="text" name="city" required placeholder="Karachi" class="w-full bg-charcoal-900 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-200 focus:outline-none focus:border-gold-500">
                            </div>
                            <div>
                                <label class="block text-xs uppercase tracking-wider text-gray-400 mb-2 font-medium">Postal Code</label>
                                <input type="text" name="postalCode" required placeholder="75600" class="w-full bg-charcoal-900 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-200 focus:outline-none focus:border-gold-500">
                            </div>
                        </div>
                        <div>
                            <label class="block text-xs uppercase tracking-wider text-gray-400 mb-2 font-medium">Payment Authorization</label>
                            <div class="bg-charcoal-900 border border-gray-700 rounded-xl p-4 flex items-center gap-3">
                                <i class="fa-solid fa-shield-halved text-gold-400 text-xl"></i>
                                <input type="text" required value="4242 •••• •••• 4242" class="bg-transparent text-sm text-gray-200 focus:outline-none w-full">
                            </div>
                        </div>
                        <button type="submit" class="w-full bg-gradient-to-r from-gold-500 to-gold-600 text-charcoal-900 font-bold py-4 rounded-xl hover:from-gold-400 hover:to-gold-500 transition shadow-lg shadow-gold-500/20 text-base">
                            Authorize Escrow Payment &rarr;
                        </button>
                    </form>
                </div>
            </main>
            ${renderFooter()}
        `;
    }

    static handleCheckout(form) {
        const order = CheckoutService.processSplitCheckout({
            fullName: form.fullName.value,
            address: form.address.value,
            city: form.city.value,
            postalCode: form.postalCode.value
        });
        if (order) {
            showToast(`Order ${order.id} confirmed & split across vendor ateliers!`);
            Router.navigate('buyer-dashboard');
        }
    }
}
