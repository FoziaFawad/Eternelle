class RegisterView {
    static render() {
        return `
            ${renderNavbar()}
            <main class="max-w-lg mx-auto px-4 py-14 flex-1 flex flex-col justify-center w-full fade-in">
                <div class="bg-charcoal-800 border border-gray-800 rounded-3xl p-8 shadow-2xl space-y-6">
                    <div class="text-center">
                        <h1 class="font-serif text-2xl font-bold text-white">Join Éternelle Gems</h1>
                        <p class="text-xs text-gray-400 mt-1">Register as a Collector or apply to open a Verified Vendor Shop</p>
                    </div>

                    <form onsubmit="event.preventDefault(); RegisterView.handleRegister(this);" class="space-y-4">
                        <div>
                            <label class="block text-xs uppercase tracking-wider text-gray-400 mb-1.5 font-medium">Full Name</label>
                            <input type="text" name="name" required placeholder="Syeda Fozia Fawad" class="w-full bg-charcoal-900 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-200 focus:outline-none focus:border-gold-500">
                        </div>
                        <div>
                            <label class="block text-xs uppercase tracking-wider text-gray-400 mb-1.5 font-medium">Email Address</label>
                            <input type="email" name="email" required placeholder="artisan@atelier.com" class="w-full bg-charcoal-900 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-200 focus:outline-none focus:border-gold-500">
                        </div>
                        <div>
                            <label class="block text-xs uppercase tracking-wider text-gray-400 mb-1.5 font-medium">Account Type</label>
                            <select name="role" onchange="document.getElementById('vendor-onboarding-fields').classList.toggle('hidden', this.value !== 'VENDOR')" class="w-full bg-charcoal-900 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-200 focus:outline-none focus:border-gold-500">
                                <option value="BUYER">Collector / Buyer Account</option>
                                <option value="VENDOR">Vendor / Jewelry Atelier Shop</option>
                            </select>
                        </div>

                        <div id="vendor-onboarding-fields" class="hidden space-y-4 border-t border-gray-700 pt-4">
                            <div class="text-xs text-gold-400 font-semibold"><i class="fa-solid fa-crown mr-1"></i> Atelier Shop Registration Details</div>
                            <div>
                                <label class="block text-xs uppercase tracking-wider text-gray-400 mb-1.5 font-medium">Shop / Brand Name</label>
                                <input type="text" name="shopName" placeholder="e.g. Swat Royal Artisans" class="w-full bg-charcoal-900 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-200 focus:outline-none focus:border-gold-500">
                            </div>
                            <div>
                                <label class="block text-xs uppercase tracking-wider text-gray-400 mb-1.5 font-medium">Atelier City / Origin</label>
                                <input type="text" name="shopOrigin" placeholder="e.g. Karachi, Pakistan" class="w-full bg-charcoal-900 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-200 focus:outline-none focus:border-gold-500">
                            </div>
                            <div>
                                <label class="block text-xs uppercase tracking-wider text-gray-400 mb-1.5 font-medium">Craftsmanship & Gemstone Specialty</label>
                                <textarea name="shopDescription" rows="2" placeholder="Describe your hallmark metals, natural gemstones, and ethical sourcing..." class="w-full bg-charcoal-900 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-200 focus:outline-none focus:border-gold-500"></textarea>
                            </div>
                        </div>

                        <button type="submit" class="w-full bg-gradient-to-r from-gold-500 to-gold-600 text-charcoal-900 font-bold py-4 rounded-xl hover:from-gold-400 hover:to-gold-500 transition shadow-lg shadow-gold-500/20 text-sm">
                            Complete Registration &rarr;
                        </button>
                    </form>
                </div>
            </main>
            ${renderFooter()}
        `;
    }

    static handleRegister(form) {
        const res = AuthService.register({
            name: form.name.value,
            email: form.email.value,
            role: form.role.value,
            shopName: form.shopName?.value,
            shopOrigin: form.shopOrigin?.value,
            shopDescription: form.shopDescription?.value
        });

        if (!res.success) {
            showToast(res.message, 'error');
            return;
        }

        if (res.user.role === ROLES.VENDOR) {
            showToast('Vendor shop registered! Awaiting Admin KYC verification to go public.');
            Router.navigate('vendor-overview');
        } else {
            showToast('Collector account created!');
            Router.navigate('home');
        }
    }
}
