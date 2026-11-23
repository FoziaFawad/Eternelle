function renderNavbar() {
    const session = AuthService.getCurrentSession();
    const cartCount = CartService.getCount();
    const route = Router.currentRoute;

    const linkStyle = (r) =>
        route === r ? 'text-gold-400 font-semibold' : 'text-gray-300 hover:text-gold-400 transition';

    return `
        <nav class="bg-charcoal-900/95 backdrop-blur border-b border-gold-500/20 sticky top-0 z-40">
            <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
                <div class="flex items-center gap-6 lg:gap-8">
                    <button type="button" onclick="Router.navigate('home')" class="flex items-center gap-3 text-left focus:outline-none">
                        <div class="w-10 h-10 rounded-full bg-gradient-to-br from-gold-400 to-gold-600 flex items-center justify-center text-charcoal-900 shadow-lg shadow-gold-500/20 shrink-0">
                            <i class="fa-solid fa-gem text-lg"></i>
                        </div>
                        <div>
                            <span class="font-serif text-xl tracking-wider text-gold-400 font-bold block leading-none">ÉTERNELLE</span>
                            <span class="text-[10px] tracking-widest text-gray-400 uppercase">Haute Joaillerie</span>
                        </div>
                    </button>

                    <div class="hidden md:flex items-center gap-6 text-sm font-medium">
                        <button type="button" onclick="FilterService.reset(); Router.navigate('catalog')" class="${linkStyle('catalog')}">Collection</button>
                        <button type="button" onclick="Router.navigate('shops')" class="${linkStyle('shops')}">Ateliers & Boutiques</button>
                        <button type="button" onclick="Router.navigate('shop-detail', { slug: 'fawad-gems' })" class="text-gold-400 hover:text-gold-300 transition flex items-center gap-1.5 bg-gold-500/10 px-3 py-1.5 rounded-full border border-gold-500/30">
                            <i class="fa-solid fa-crown text-xs"></i> Fawad Gems Flagship
                        </button>
                    </div>
                </div>

                <div class="flex items-center gap-3">
                    <div class="relative hidden lg:block">
                        <input
                            type="text"
                            placeholder="Search sapphires, emeralds..."
                            value="${FilterService.query}"
                            class="bg-charcoal-800 text-sm rounded-full pl-10 pr-4 py-2 border border-gray-700 focus:border-gold-500 focus:outline-none w-60 text-gray-200 placeholder-gray-500"
                            onkeydown="if(event.key==='Enter'){ FilterService.setQuery(this.value); Router.navigate('catalog'); }"
                        >
                        <i class="fa-solid fa-magnifying-glass absolute left-3.5 top-3 text-gray-500 text-xs"></i>
                    </div>

                    ${
                        session.isLoggedIn && session.user.role === ROLES.VENDOR
                            ? `<button type="button" onclick="Router.navigate('vendor-overview')" class="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-full bg-gold-500/15 border border-gold-500/40 text-gold-400 hover:bg-gold-500/25 transition">
                                <i class="fa-solid fa-store"></i> Seller Studio
                               </button>`
                            : ''
                    }

                    ${
                        session.isLoggedIn && session.user.role === ROLES.ADMIN
                            ? `<button type="button" onclick="Router.navigate('admin-overview')" class="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-full bg-red-500/15 border border-red-500/40 text-red-300 hover:bg-red-500/25 transition">
                                <i class="fa-solid fa-shield-halved"></i> Admin Monitor
                               </button>`
                            : ''
                    }

                    <button type="button" onclick="Router.navigate('cart')" aria-label="Shopping Bag" class="relative p-2.5 text-gray-300 hover:text-gold-400 bg-charcoal-800 rounded-full border border-gray-800 hover:border-gold-500/40 transition">
                        <i class="fa-solid fa-bag-shopping"></i>
                        <span class="cart-count-badge absolute -top-1 -right-1 bg-gold-500 text-charcoal-900 text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center ${cartCount === 0 ? 'hidden' : ''}">
                            ${cartCount}
                        </span>
                    </button>

                    ${
                        session.isLoggedIn
                            ? `
                        <div class="relative" id="user-menu-wrapper">
                            <button type="button" onclick="toggleUserDropdown(event)" class="flex items-center gap-2 bg-charcoal-800 hover:bg-charcoal-700 px-3 py-2 rounded-full border border-gray-700 text-sm transition">
                                <div class="w-7 h-7 rounded-full bg-gold-500 text-charcoal-900 font-bold flex items-center justify-center text-xs">${session.user.name.charAt(0)}</div>
                                <span class="hidden sm:inline max-w-[110px] truncate text-gray-200">${session.user.name}</span>
                                <i class="fa-solid fa-chevron-down text-xs text-gray-400"></i>
                            </button>
                            <div id="user-dropdown-menu" class="hidden absolute right-0 mt-2 w-56 bg-charcoal-800 border border-gray-700 rounded-2xl shadow-2xl py-2 z-50">
                                <div class="px-4 py-2 border-b border-gray-700 text-xs text-gray-400">
                                    Signed in as <span class="text-gold-400 font-semibold">${session.user.role}</span>
                                </div>
                                ${
                                    session.user.role === ROLES.ADMIN
                                        ? `<button type="button" onclick="Router.navigate('admin-overview')" class="w-full text-left px-4 py-2.5 text-sm text-gray-300 hover:bg-charcoal-700 hover:text-gold-400"><i class="fa-solid fa-shield-halved mr-2"></i> Sovereign Governance</button>`
                                        : ''
                                }
                                ${
                                    session.user.role === ROLES.VENDOR
                                        ? `<button type="button" onclick="Router.navigate('vendor-overview')" class="w-full text-left px-4 py-2.5 text-sm text-gray-300 hover:bg-charcoal-700 hover:text-gold-400"><i class="fa-solid fa-store mr-2"></i> Vendor Atelier Portal</button>`
                                        : ''
                                }
                                <button type="button" onclick="Router.navigate('buyer-dashboard')" class="w-full text-left px-4 py-2.5 text-sm text-gray-300 hover:bg-charcoal-700 hover:text-gold-400"><i class="fa-solid fa-user mr-2"></i> Collector Orders</button>
                                <button type="button" onclick="AuthService.logout()" class="w-full text-left px-4 py-2.5 text-sm text-red-400 hover:bg-charcoal-700 border-t border-gray-700/60 mt-1"><i class="fa-solid fa-arrow-right-from-bracket mr-2"></i> Logout</button>
                            </div>
                        </div>
                    `
                            : `
                        <div class="hidden sm:flex items-center gap-2">
                            <button type="button" onclick="Router.navigate('login')" class="text-sm font-medium px-4 py-2 text-gray-300 hover:text-gold-400 transition">Sign In</button>
                            <button type="button" onclick="Router.navigate('register')" class="text-sm font-medium px-4 py-2 bg-gradient-to-r from-gold-500 to-gold-600 text-charcoal-900 font-bold rounded-full hover:from-gold-400 hover:to-gold-500 transition shadow-lg shadow-gold-500/20">Open Shop / Join</button>
                        </div>
                    `
                    }

                    <button type="button" onclick="toggleMobileMenu()" aria-label="Toggle Menu" class="md:hidden p-2.5 text-gray-300 hover:text-gold-400 bg-charcoal-800 rounded-xl border border-gray-700">
                        <i class="fa-solid fa-bars"></i>
                    </button>
                </div>
            </div>

            <div id="mobile-nav-drawer" class="hidden md:hidden bg-charcoal-800 border-t border-gray-800 px-4 py-4 space-y-3">
                <input
                    type="text"
                    placeholder="Search collection..."
                    class="w-full bg-charcoal-900 text-sm rounded-xl px-4 py-2.5 border border-gray-700 focus:border-gold-500 focus:outline-none text-gray-200"
                    onkeydown="if(event.key==='Enter'){ FilterService.setQuery(this.value); Router.navigate('catalog'); }"
                >
                <button type="button" onclick="FilterService.reset(); Router.navigate('catalog')" class="block w-full text-left py-2 text-sm text-gray-200 hover:text-gold-400">Collection Catalog</button>
                <button type="button" onclick="Router.navigate('shops')" class="block w-full text-left py-2 text-sm text-gray-200 hover:text-gold-400">Ateliers & Boutiques</button>
                <button type="button" onclick="Router.navigate('shop-detail', { slug: 'fawad-gems' })" class="block w-full text-left py-2 text-sm text-gold-400 font-semibold"><i class="fa-solid fa-crown mr-1"></i> Fawad Gems Flagship</button>
                ${
                    !session.isLoggedIn
                        ? `<div class="pt-2 border-t border-gray-700 flex gap-2">
                            <button type="button" onclick="Router.navigate('login')" class="flex-1 py-2.5 rounded-xl bg-charcoal-900 border border-gray-700 text-sm text-gray-200">Sign In</button>
                            <button type="button" onclick="Router.navigate('register')" class="flex-1 py-2.5 rounded-xl bg-gold-500 text-charcoal-900 font-bold text-sm">Register</button>
                           </div>`
                        : ''
                }
            </div>
        </nav>
    `;
}
