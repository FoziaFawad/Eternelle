class LoginView {
    static render() {
        return `
            ${renderNavbar()}
            <main class="max-w-md mx-auto px-4 py-16 flex-1 flex flex-col justify-center w-full fade-in">
                <div class="bg-charcoal-800 border border-gray-800 rounded-3xl p-8 shadow-2xl space-y-6">
                    <div class="text-center">
                        <div class="w-12 h-12 rounded-full bg-gold-500 text-charcoal-900 font-bold flex items-center justify-center mx-auto mb-4 text-xl shadow-lg shadow-gold-500/20">
                            <i class="fa-solid fa-gem"></i>
                        </div>
                        <h1 class="font-serif text-2xl font-bold text-white">Sign In to Éternelle</h1>
                        <p class="text-xs text-gray-400 mt-1">Access Buyer, Vendor Atelier, or Sovereign Admin portals</p>
                    </div>

                    <form onsubmit="event.preventDefault(); LoginView.handleLogin(this);" class="space-y-4">
                        <div>
                            <label class="block text-xs uppercase tracking-wider text-gray-400 mb-2 font-medium">Email Address</label>
                            <input type="email" id="login-email" name="email" required placeholder="fawad@gems.com" class="w-full bg-charcoal-900 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-200 focus:outline-none focus:border-gold-500">
                        </div>
                        <div>
                            <label class="block text-xs uppercase tracking-wider text-gray-400 mb-2 font-medium">Password</label>
                            <input type="password" name="password" required value="sovereign123" class="w-full bg-charcoal-900 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-200 focus:outline-none focus:border-gold-500">
                        </div>
                        <button type="submit" class="w-full bg-gradient-to-r from-gold-500 to-gold-600 text-charcoal-900 font-bold py-4 rounded-xl hover:from-gold-400 hover:to-gold-500 transition shadow-lg shadow-gold-500/20 text-sm">
                            Sign In &rarr;
                        </button>
                    </form>

                    <div class="border-t border-gray-700 pt-4 text-center space-y-2">
                        <span class="text-xs text-gray-400 block">One-Click Role Demo Fill:</span>
                        <div class="flex flex-wrap justify-center gap-2 text-xs">
                            <button type="button" onclick="document.getElementById('login-email').value='buyer@eternelle.com'" class="px-3 py-1.5 rounded-lg bg-charcoal-900 border border-gray-700 text-gold-400 hover:border-gold-500">Buyer</button>
                            <button type="button" onclick="document.getElementById('login-email').value='fawad@gems.com'" class="px-3 py-1.5 rounded-lg bg-charcoal-900 border border-gray-700 text-gold-400 hover:border-gold-500">Vendor (Fawad Gems)</button>
                            <button type="button" onclick="document.getElementById('login-email').value='admin@eternelle.com'" class="px-3 py-1.5 rounded-lg bg-charcoal-900 border border-gray-700 text-red-300 hover:border-red-400">Admin Monitor</button>
                        </div>
                    </div>

                    <div class="text-center text-xs text-gray-400">
                        New collector or artisan? <button type="button" onclick="Router.navigate('register')" class="text-gold-400 font-semibold hover:underline">Register here</button>
                    </div>
                </div>
            </main>
            ${renderFooter()}
        `;
    }

    static handleLogin(form) {
        const res = AuthService.login(form.email.value);
        if (!res.success) {
            showToast(res.message, 'error');
            return;
        }
        showToast(`Welcome back, ${res.user.name}!`);
        if (res.user.role === ROLES.ADMIN) Router.navigate('admin-overview');
        else if (res.user.role === ROLES.VENDOR) Router.navigate('vendor-overview');
        else Router.navigate('home');
    }
}
