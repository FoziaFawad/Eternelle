/* ================= ÉTERNELLE GEMS — MONGODB-BACKED MARKETPLACE APP ================= */
(function () {
    const JEWELRY_FALLBACK_SVG =
        'data:image/svg+xml;utf8,' +
        encodeURIComponent(
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 450"><rect width="600" height="450" fill="#f3ede3"/><circle cx="300" cy="225" r="130" fill="none" stroke="#a67b48" stroke-opacity="0.25" stroke-width="2"/><polygon points="240,165 360,165 405,220 300,335 195,220" fill="#faf7f2" stroke="#a67b48" stroke-width="2.5"/><line x1="195" y1="220" x2="405" y2="220" stroke="#c59b62" stroke-width="1.8"/><text x="300" y="390" text-anchor="middle" fill="#8e6534" font-family="serif" font-size="18" letter-spacing="4">ETERNELLE</text></svg>`
        );

    window.JEWELRY_FALLBACK_SVG = JEWELRY_FALLBACK_SVG;

    const AppState = {
        route: 'showcase', // showcase | categories | product-detail | shops | auth | cart | checkout | dashboard
        showcaseSlide: 0,
        authTab: 'login', // login | register
        registerRole: 'BUYER', // BUYER | SELLER

        // Verified server session
        user: null,
        sellerShop: null,
        sellerStats: null,
        unreadNotifications: 0,
        emailGateway: null,
        pendingVerification: null,
        verifiedLoginEmail: '',
        verifiedBannerMessage: '',

        // Dynamic DB data (ZERO hardcoded records)
        productCategories: [],
        shopCategories: [],
        supportedMetals: [],
        shops: [],
        products: [],
        activeProduct: null,
        activeProductId: '',
        productDetailQty: 1,
        pendingCartAction: null,
        selectedPaymentMethod: 'ESCROW_CARD',
        cart: { items: [], itemCount: 0, subtotal: 0 },

        // Portal datasets loaded from MongoDB
        buyerOrders: [],
        sellerProducts: [],
        sellerOrders: [],
        notifications: [],
        adminOverview: null,
        adminUsers: [],
        adminProducts: [],
        adminOrders: [],
        adminCategories: [],
        adminShopSearch: '',
        adminProductSearch: '',
        adminProductShopFilter: '',
        adminProductStatusFilter: 'ALL',
        adminUserSearch: '',
        adminUserRoleFilter: 'ALL',
        adminUserStatusFilter: 'ALL',

        // Filters
        selectedCategory: 'All', // slug or 'All'
        homeCategoryFilter: 'All', // slug or 'All' for Home Page scroll showcase
        selectedMetal: 'All Metals',
        selectedShopSlug: '',
        selectedShopCategory: 'all',
        searchQuery: '',
        sortBy: 'default',

        // Portal sub-tabs
        buyerTab: 'orders',
        sellerTab: 'inventory',
        adminTab: 'shops',

        loading: false
    };

    window.AppState = AppState;

    function esc(val) {
        return String(val ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function formatMoney(n) {
        return '$' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
    }

    function formatDate(d) {
        if (!d) return '';
        return new Date(d).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
    }

    function showToast(msg, type = 'success') {
        const stack = document.getElementById('toast-container');
        if (!stack) return;
        const el = document.createElement('div');
        el.className = `toast-item ${type === 'error' ? 'error' : ''}`;
        el.textContent = msg;
        stack.appendChild(el);
        setTimeout(() => el.remove(), 3800);
    }
    window.showToast = showToast;

    function renderImageUploadField({ name, label, value = '', folder = 'products', placeholder = 'https://res.cloudinary.com/...' }) {
        const uid = `img-up-${name}-${Math.random().toString(36).slice(2, 8)}`;
        const safeVal = esc(value || '');
        return `
            <div class="field-group" data-upload-wrapper="${uid}">
                <label class="field-label">${esc(label)}</label>
                <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
                    <img id="${uid}-preview" src="${safeVal || JEWELRY_FALLBACK_SVG}" onerror="this.src=JEWELRY_FALLBACK_SVG" alt="Preview" style="width:52px; height:52px; border-radius:10px; object-fit:cover; border:1px solid var(--border-gold); flex-shrink:0; background:var(--bg-cream);">
                    <div style="flex:1; min-width:180px; display:flex; flex-direction:column; gap:6px;">
                        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                            <label for="${uid}-file" id="${uid}-btn" class="filter-pill" style="cursor:pointer; border-color:var(--border-gold); color:var(--gold-deep); background:var(--bg-subtle); margin:0;">
                                Upload Image
                            </label>
                            <input id="${uid}-file" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" style="display:none;" onchange="handleImageFileSelect(this, '${uid}', '${esc(folder)}')">
                            <span id="${uid}-status" style="font-size:11px; color:var(--ink-muted);">JPG, PNG, WEBP up to 5 MB (or paste URL below)</span>
                        </div>
                        <input id="${uid}-url" type="url" name="${esc(name)}" value="${safeVal}" placeholder="${esc(placeholder)}" class="luxury-input" style="width:100%;" oninput="const img=document.getElementById('${uid}-preview'); if(img) img.src=this.value.trim()||JEWELRY_FALLBACK_SVG;">
                    </div>
                </div>
            </div>
        `;
    }

    window.handleImageFileSelect = async function handleImageFileSelect(fileInput, uid, folder) {
        const file = fileInput && fileInput.files && fileInput.files[0];
        if (!file) return;

        if (file.size > 5 * 1024 * 1024) {
            showToast('Image must be 5 MB or smaller.', 'error');
            fileInput.value = '';
            return;
        }

        const btn = document.getElementById(`${uid}-btn`);
        const statusEl = document.getElementById(`${uid}-status`);
        const urlInput = document.getElementById(`${uid}-url`);
        const preview = document.getElementById(`${uid}-preview`);

        if (btn) btn.textContent = 'Uploading...';
        if (statusEl) statusEl.textContent = `Uploading "${file.name}"...`;

        try {
            const res = await ApiClient.uploads.image(file, folder || 'products');
            if (urlInput) urlInput.value = res.url;
            if (preview) preview.src = res.url;
            if (statusEl) statusEl.innerHTML = `<span style="color:#15803d; font-weight:600;">Uploaded ✓</span>`;
            showToast('Image uploaded and ready to save.');
        } catch (err) {
            if (statusEl) statusEl.innerHTML = `<span style="color:#b91c1c;">Upload failed</span>`;
            showToast(err.message || 'Image upload failed.', 'error');
        } finally {
            if (btn) btn.textContent = 'Upload Image';
            fileInput.value = '';
        }
    };

    function openModal(html) {
        const root = document.getElementById('modal-root');
        if (!root) return;
        root.innerHTML = `
            <div class="modal-dialog" role="dialog" aria-modal="true">
                <button type="button" class="modal-close" aria-label="Close" onclick="closeModal()">&times;</button>
                ${html}
            </div>
        `;
        root.classList.add('open');
    }
    window.openModal = openModal;

    function closeModal() {
        const root = document.getElementById('modal-root');
        if (!root) return;
        root.classList.remove('open');
        root.innerHTML = '';
    }
    window.closeModal = closeModal;

    /* ================= HEADER & SESSION SYNC ================= */
    function syncHeaderState() {
        const badge = document.getElementById('header-bag-count');
        const bagBtn = document.getElementById('header-bag-btn');
        const authBtn = document.getElementById('nav-auth-btn');
        const primaryCta = document.getElementById('header-primary-cta');

        if (badge) badge.textContent = AppState.cart.itemCount || 0;

        const user = AppState.user;
        if (bagBtn) {
            // Buyers & guests see shopping bag; Sellers & Admins manage their portals
            bagBtn.style.display = user && (user.role === 'SELLER' || user.role === 'ADMIN') ? 'none' : 'inline-flex';
        }

        if (authBtn) {
            if (user) {
                const roleLabel = user.role === 'SELLER' ? 'Seller' : user.role === 'ADMIN' ? 'Admin' : 'Buyer';
                const notifDot =
                    user.role === 'SELLER' && AppState.unreadNotifications > 0
                        ? ` <span class="notif-dot">${AppState.unreadNotifications}</span>`
                        : '';
                authBtn.innerHTML = `${esc(user.name.split(' ')[0])} (${roleLabel})${notifDot}`;
                authBtn.dataset.route = 'dashboard';
                authBtn.onclick = () => AppRouter.go('dashboard');
            } else {
                authBtn.textContent = 'Sign In / Join';
                authBtn.dataset.route = 'auth';
                authBtn.onclick = () => AppRouter.go('auth');
            }
        }

        if (primaryCta) {
            if (user && user.role === 'SELLER') {
                primaryCta.innerHTML = AppState.sellerShop
                    ? `Manage Shop <span class="btn-circle"></span>`
                    : `Create Your Shop <span class="btn-circle"></span>`;
                primaryCta.onclick = () => AppRouter.go('dashboard');
            } else if (user && user.role === 'ADMIN') {
                primaryCta.innerHTML = `Governance <span class="btn-circle"></span>`;
                primaryCta.onclick = () => AppRouter.go('dashboard');
            } else {
                primaryCta.innerHTML = `Explore Boutique <span class="btn-circle"></span>`;
                primaryCta.onclick = () => AppRouter.go('categories');
            }
        }
    }

    /* ================= DATA LOADERS (100% MONGODB) ================= */
    async function restoreSession() {
        try {
            const data = await ApiClient.auth.me();
            applySessionData(data);
        } catch (err) {
            if (err.status === 401) {
                try {
                    const refreshed = await ApiClient.auth.refresh();
                    if (refreshed && refreshed.user) {
                        applySessionData(refreshed);
                        return;
                    }
                } catch {
                    // Not signed in
                }
            }
            clearLocalSession();
        }
    }

    function applySessionData(data) {
        AppState.user = data.user || null;
        AppState.sellerShop = data.shop || null;
        AppState.unreadNotifications = data.unreadNotifications || 0;
        if (data.emailGateway) AppState.emailGateway = data.emailGateway;
        syncHeaderState();
    }

    function clearLocalSession() {
        AppState.user = null;
        AppState.sellerShop = null;
        AppState.sellerStats = null;
        AppState.unreadNotifications = 0;
        AppState.cart = { items: [], itemCount: 0, subtotal: 0 };
        AppState.buyerOrders = [];
        AppState.sellerProducts = [];
        AppState.sellerOrders = [];
        AppState.notifications = [];
        syncHeaderState();
    }

    async function loadCategoriesAndMetals() {
        const data = await ApiClient.categories.list();
        AppState.productCategories = data.productCategories || [];
        AppState.shopCategories = data.shopCategories || [];
        AppState.supportedMetals = data.supportedMetals || [];
    }

    async function loadShops() {
        const params = {};
        if (AppState.selectedShopCategory && AppState.selectedShopCategory !== 'all') {
            params.category = AppState.selectedShopCategory;
        }
        const data = await ApiClient.shops.list(params);
        AppState.shops = data.shops || [];
    }

    async function loadProducts() {
        const params = {};
        if (AppState.selectedCategory && AppState.selectedCategory !== 'All') {
            params.category = AppState.selectedCategory;
        }
        if (AppState.selectedMetal && AppState.selectedMetal !== 'All Metals') {
            params.metal = AppState.selectedMetal;
        }
        if (AppState.selectedShopSlug) {
            params.shopSlug = AppState.selectedShopSlug;
        }
        if (AppState.searchQuery.trim()) {
            params.search = AppState.searchQuery.trim();
        }
        if (AppState.sortBy && AppState.sortBy !== 'default') {
            params.sort = AppState.sortBy;
        }
        const data = await ApiClient.products.list(params);
        AppState.products = data.products || [];
    }

    async function loadBuyerCart() {
        if (!AppState.user || AppState.user.role !== 'BUYER') {
            AppState.cart = { items: [], itemCount: 0, subtotal: 0 };
            syncHeaderState();
            return;
        }
        try {
            AppState.cart = await ApiClient.cart.get();
        } catch {
            AppState.cart = { items: [], itemCount: 0, subtotal: 0 };
        }
        syncHeaderState();
    }

    async function loadDashboardData() {
        if (!AppState.user) return;

        if (AppState.user.role === 'BUYER') {
            const data = await ApiClient.orders.myOrders();
            AppState.buyerOrders = data.orders || [];
        } else if (AppState.user.role === 'SELLER') {
            await loadCategoriesAndMetals();
            const shopRes = await ApiClient.shops.me();
            AppState.sellerShop = shopRes.shop || null;
            AppState.sellerStats = shopRes.stats || null;
            AppState.emailGateway = shopRes.emailGateway || AppState.emailGateway;

            if (AppState.sellerShop) {
                const [prodRes, ordRes, notifRes] = await Promise.all([
                    ApiClient.products.mine(),
                    ApiClient.orders.shopOrders(),
                    ApiClient.notifications.list()
                ]);
                AppState.sellerProducts = prodRes.products || [];
                AppState.sellerOrders = ordRes.orders || [];
                AppState.notifications = notifRes.notifications || [];
                AppState.unreadNotifications = AppState.notifications.filter((n) => !n.read).length;
            }
            syncHeaderState();
        } else if (AppState.user.role === 'ADMIN') {
            const [ov, usersRes, ordRes, catsRes, prodsRes] = await Promise.all([
                ApiClient.admin.overview(),
                ApiClient.admin.users(),
                ApiClient.admin.orders(),
                ApiClient.categories.list({ includeInactive: 'true' }),
                ApiClient.products.list({ includeAll: 'true' })
            ]);
            AppState.adminOverview = ov;
            AppState.adminUsers = usersRes.users || [];
            AppState.adminOrders = ordRes.orders || [];
            AppState.adminCategories = catsRes.categories || [];
            AppState.adminProducts = prodsRes.products || [];
            AppState.productCategories = catsRes.productCategories || [];
            AppState.shopCategories = catsRes.shopCategories || [];
            AppState.supportedMetals = catsRes.supportedMetals || AppState.supportedMetals;
        }
    }

    /* ================= ROUTER ================= */
    const AppRouter = {
        async go(route, opts = {}) {
            if (opts.category !== undefined) AppState.selectedCategory = opts.category;
            if (opts.shopSlug !== undefined) AppState.selectedShopSlug = opts.shopSlug;
            if (opts.shopCategory !== undefined) AppState.selectedShopCategory = opts.shopCategory;
            if (opts.authTab !== undefined) AppState.authTab = opts.authTab;
            if (opts.registerRole !== undefined) AppState.registerRole = opts.registerRole;
            if (opts.productId !== undefined) {
                AppState.activeProductId = opts.productId;
                AppState.productDetailQty = 1;
            }

            if (route === 'dashboard' && !AppState.user) {
                route = 'auth';
                AppState.authTab = 'login';
            }

            if ((route === 'cart' || route === 'checkout') && AppState.user && AppState.user.role !== 'BUYER') {
                showToast('Only Buyer accounts place orders. Sellers manage their shop from the Seller Studio.', 'error');
                route = 'dashboard';
            }

            if (route === 'checkout' && !AppState.user) {
                showToast('Please sign in or register as a Buyer to enter delivery details.', 'error');
                route = 'auth';
                AppState.authTab = 'register';
                AppState.registerRole = 'BUYER';
            }

            AppState.route = route;

            const isShowcase = route === 'showcase';
            document.getElementById('showcase-stage')?.classList.toggle('hidden-stage', !isShowcase);
            document.getElementById('showcase-controls')?.classList.toggle('hidden-stage', !isShowcase);

            const overlay = document.getElementById('marketplace-overlay');
            overlay?.classList.toggle('active', !isShowcase);
            document.body.classList.toggle('modal-mode', !isShowcase);

            const navActiveRoute = route === 'product-detail' ? 'categories' : route;
            document.querySelectorAll('.header-nav .nav-link').forEach((btn) => {
                btn.classList.toggle('active', btn.dataset.route === navActiveRoute);
            });

            if (isShowcase) {
                if (typeof opts.slide === 'number' && window.scrollToMilestone) {
                    window.scrollToMilestone(opts.slide);
                }
                Promise.all([
                    AppState.productCategories.length ? Promise.resolve() : loadCategoriesAndMetals(),
                    AppState.shops.length ? Promise.resolve() : loadShops(),
                    AppState.products.length ? Promise.resolve() : loadProducts()
                ])
                    .then(() => renderHomeMarketplaceSection())
                    .catch(() => renderHomeMarketplaceSection());
                return;
            }

            overlay?.scrollTo({ top: 0, behavior: 'auto' });
            AppState.loading = true;
            renderMarketplaceView();
            try {
                if (route === 'categories') {
                    await Promise.all([loadCategoriesAndMetals(), loadShops(), loadProducts()]);
                } else if (route === 'product-detail') {
                    const id = AppState.activeProductId;
                    if (!id) {
                        AppState.route = 'categories';
                        await Promise.all([loadCategoriesAndMetals(), loadShops(), loadProducts()]);
                    } else {
                        const [prodRes] = await Promise.all([
                            ApiClient.products.get(id),
                            AppState.products.length ? Promise.resolve() : loadProducts()
                        ]);
                        AppState.activeProduct = prodRes.product || null;
                    }
                } else if (route === 'shops') {
                    await Promise.all([loadCategoriesAndMetals(), loadShops()]);
                } else if (route === 'cart') {
                    await loadBuyerCart();
                } else if (route === 'checkout') {
                    await loadBuyerCart();
                    if (!AppState.cart.items.length) {
                        showToast('Your cart is empty. Add a product first.', 'error');
                        AppState.route = 'cart';
                    }
                } else if (route === 'dashboard') {
                    await loadDashboardData();
                }
            } catch (err) {
                showToast(err.message || 'Unable to load right now. Please try again.', 'error');
            } finally {
                AppState.loading = false;
                renderMarketplaceView();
            }
        }
    };
    window.AppRouter = AppRouter;

    window.viewProduct = function viewProduct(productId) {
        AppRouter.go('product-detail', { productId });
    };

    window.adjustDetailQty = function adjustDetailQty(delta) {
        const maxStock = Math.max(1, Number(AppState.activeProduct?.stock || 1));
        AppState.productDetailQty = Math.max(1, Math.min(maxStock, (AppState.productDetailQty || 1) + delta));
        renderMarketplaceView();
    };

    let searchDebounce = null;
    window.handleCatalogSearch = function handleCatalogSearch(val) {
        AppState.searchQuery = val;
        clearTimeout(searchDebounce);
        searchDebounce = setTimeout(async () => {
            try {
                await loadProducts();
                renderMarketplaceView();
            } catch (err) {
                showToast(err.message, 'error');
            }
        }, 220);
    };

    window.applyCatalogFilter = async function applyCatalogFilter(patch) {
        Object.assign(AppState, patch);
        try {
            await loadProducts();
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    window.applyShopCategoryFilter = async function applyShopCategoryFilter(slug) {
        AppState.selectedShopCategory = slug;
        try {
            await loadShops();
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    /* ================= AUTH ACTIONS ================= */
    window.updatePasswordStrengthUI = function updatePasswordStrengthUI(pw) {
        const rules = {
            len: pw.length >= 8,
            upper: /[A-Z]/.test(pw),
            lower: /[a-z]/.test(pw),
            num: /[0-9]/.test(pw),
            sym: /[^A-Za-z0-9]/.test(pw)
        };
        const passed = Object.values(rules).filter(Boolean).length;
        const bar = document.getElementById('pw-strength-bar');
        const label = document.getElementById('pw-strength-label');

        if (bar) {
            bar.style.width = `${(passed / 5) * 100}%`;
            bar.style.background =
                passed <= 2 ? '#ef4444' : passed <= 4 ? '#f59e0b' : '#22c55e';
        }
        if (label) {
            label.textContent =
                passed === 0
                    ? 'Enter a strong password'
                    : passed <= 2
                        ? 'Weak'
                        : passed <= 4
                            ? 'Almost strong'
                            : 'Strong password ✓';
        }
        for (const [key, ok] of Object.entries(rules)) {
            const el = document.getElementById(`pw-rule-${key}`);
            if (el) el.classList.toggle('met', ok);
        }
    };

    window.togglePasswordVisibility = function togglePasswordVisibility(inputId, btn) {
        const input = document.getElementById(inputId);
        if (!input) return;
        const showing = input.type === 'text';
        input.type = showing ? 'password' : 'text';
        btn.textContent = showing ? 'Show' : 'Hide';
    };

    window.selectRegisterRole = function selectRegisterRole(role) {
        AppState.registerRole = role;
        renderMarketplaceView();
    };

    async function runPendingCartActionIfAny() {
        const pending = AppState.pendingCartAction;
        AppState.pendingCartAction = null;
        if (!pending || !AppState.user || AppState.user.role !== 'BUYER') return false;
        try {
            const res = await ApiClient.cart.addItem(pending.productId, pending.qty || 1);
            AppState.cart = { items: res.items, itemCount: res.itemCount, subtotal: res.subtotal };
            syncHeaderState();
            showToast(res.message || 'Item added to your cart.');
            await AppRouter.go(pending.nextRoute || 'cart');
            return true;
        } catch (err) {
            showToast(err.message || 'Could not add item to cart.', 'error');
            return false;
        }
    }

    window.submitLogin = async function submitLogin(form) {
        const btn = form.querySelector('button[type="submit"]');
        const prevText = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Signing In...';

        try {
            const data = await ApiClient.auth.login({
                email: form.email.value.trim(),
                password: form.password.value
            });
            AppState.verifiedBannerMessage = '';
            AppState.verifiedLoginEmail = '';
            AppState.pendingVerification = null;
            applySessionData(data);
            await loadBuyerCart();
            showToast(data.message || 'Signed in successfully.');
            if (data.user.role === 'BUYER') {
                const redirected = await runPendingCartActionIfAny();
                if (!redirected) AppRouter.go('categories');
            } else {
                AppState.pendingCartAction = null;
                AppRouter.go('dashboard');
            }
        } catch (err) {
            showToast(err.message || 'Sign in failed.', 'error');
        } finally {
            btn.disabled = false;
            btn.textContent = prevText;
        }
    };

    window.submitRegister = async function submitRegister(form) {
        const password = form.password.value;
        const confirmPassword = form.confirmPassword.value;
        if (password !== confirmPassword) {
            showToast('Passwords do not match.', 'error');
            return;
        }

        const btn = form.querySelector('button[type="submit"]');
        const prevText = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Sending Verification Code...';

        try {
            const payload = {
                name: form.name.value.trim(),
                email: form.email.value.trim(),
                password,
                confirmPassword,
                role: AppState.registerRole,
                phone: form.phone ? form.phone.value.trim() : '',
                shippingAddress: form.shippingAddress ? form.shippingAddress.value.trim() : ''
            };

            const data = await ApiClient.auth.register(payload);
            if (data.verificationRequired) {
                AppState.pendingVerification = {
                    email: data.email || payload.email.toLowerCase(),
                    role: data.role || AppState.registerRole,
                    expiresInMinutes: data.expiresInMinutes || 10,
                    previewUrl: data.previewUrl || ''
                };
                AppState.authTab = 'register';
                showToast(data.message || 'Verification code sent to your email.');
                renderMarketplaceView();
                return;
            }

            // Fallback in case direct session ever returned
            applySessionData(data);
            await loadBuyerCart();
            showToast(data.message || 'Account created!');
            AppRouter.go(data.user?.role === 'SELLER' ? 'dashboard' : 'categories');
        } catch (err) {
            showToast(err.message || 'Registration failed.', 'error');
        } finally {
            btn.disabled = false;
            btn.textContent = prevText;
        }
    };

    window.submitVerifyEmail = async function submitVerifyEmail(form) {
        const pending = AppState.pendingVerification;
        if (!pending || !pending.email) {
            showToast('Please complete the sign-up form first.', 'error');
            return;
        }
        const code = String(form.code.value || '').replace(/\s+/g, '');
        if (!/^\d{6}$/.test(code)) {
            showToast('Please enter the 6-digit verification code from your email.', 'error');
            return;
        }

        const btn = form.querySelector('button[type="submit"]');
        const prevText = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Verifying Code...';

        try {
            const data = await ApiClient.auth.verifyEmail({
                email: pending.email,
                code
            });
            const verifiedEmail = data.email || pending.email;
            AppState.pendingVerification = null;
            AppState.verifiedLoginEmail = verifiedEmail;
            AppState.verifiedBannerMessage =
                data.message || 'Email verified and your account has been created! Please sign in below.';
            AppState.authTab = 'login';
            showToast(AppState.verifiedBannerMessage);
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message || 'Verification failed.', 'error');
        } finally {
            btn.disabled = false;
            btn.textContent = prevText;
        }
    };

    window.resendVerificationCode = async function resendVerificationCode(btn) {
        const pending = AppState.pendingVerification;
        if (!pending || !pending.email) return;
        const prevText = btn ? btn.textContent : '';
        if (btn) {
            btn.disabled = true;
            btn.textContent = 'Sending...';
        }
        try {
            const data = await ApiClient.auth.resendVerification({ email: pending.email });
            if (data.previewUrl) {
                AppState.pendingVerification.previewUrl = data.previewUrl;
            }
            showToast(data.message || 'A new verification code has been sent to your email.');
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message || 'Unable to resend code right now.', 'error');
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.textContent = prevText;
            }
        }
    };

    window.cancelPendingVerification = function cancelPendingVerification() {
        AppState.pendingVerification = null;
        renderMarketplaceView();
    };

    window.logoutUser = async function logoutUser(allDevices = false) {
        try {
            if (allDevices) await ApiClient.auth.logoutAll();
            else await ApiClient.auth.logout();
        } catch {
            // Ignore
        }
        clearLocalSession();
        showToast(allDevices ? 'Signed out of all devices.' : 'Signed out securely.');
        AppRouter.go('auth', { authTab: 'login' });
    };

    /* ================= BUYER CART & CHECKOUT ACTIONS ================= */
    window.addToBag = async function addToBag(productId, qty = 1, nextRoute = 'cart') {
        const safeQty = Math.max(1, parseInt(qty, 10) || 1);
        if (!AppState.user) {
            AppState.pendingCartAction = { productId, qty: safeQty, nextRoute };
            showToast('Sign in or register as a Buyer — your item will be added to your cart right away.', 'error');
            AppRouter.go('auth', { authTab: 'register', registerRole: 'BUYER' });
            return;
        }
        if (AppState.user.role !== 'BUYER') {
            showToast('Seller & Admin accounts cannot place orders. Sign in with a Buyer account to shop.', 'error');
            return;
        }
        try {
            const data = await ApiClient.cart.addItem(productId, safeQty);
            AppState.cart = { items: data.items, itemCount: data.itemCount, subtotal: data.subtotal };
            syncHeaderState();
            showToast(data.message || 'Added to your cart.');
            await AppRouter.go(nextRoute || 'cart');
        } catch (err) {
            showToast(err.message || 'Could not add item.', 'error');
        }
    };

    window.updateBagQty = async function updateBagQty(productId, nextQty) {
        try {
            const data = await ApiClient.cart.setQty(productId, nextQty);
            AppState.cart = { items: data.items, itemCount: data.itemCount, subtotal: data.subtotal };
            syncHeaderState();
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    window.selectPaymentMethod = function selectPaymentMethod(method) {
        AppState.selectedPaymentMethod = method;
        document.querySelectorAll('.payment-choice-card').forEach((el) => {
            el.classList.toggle('selected', el.dataset.method === method);
        });
        const hidden = document.getElementById('checkout-payment-method');
        if (hidden) hidden.value = method;
    };

    window.placeEscrowOrder = async function placeEscrowOrder(form) {
        const btn = form.querySelector('button[type="submit"]');
        const prevText = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Completing Order & Sending Confirmations...';

        try {
            const street = (form.streetAddress?.value || '').trim();
            const city = (form.city?.value || '').trim();
            const postal = (form.postalCode?.value || '').trim();
            const country = (form.country?.value || '').trim();
            const composedAddress = [street, city, postal, country].filter(Boolean).join(', ');
            const finalAddress = composedAddress || (form.shippingAddress?.value || '').trim();

            const data = await ApiClient.orders.place({
                buyerName: form.buyerName.value.trim(),
                buyerEmail: form.buyerEmail.value.trim(),
                buyerPhone: form.buyerPhone.value.trim(),
                shippingAddress: finalAddress,
                notes: (form.notes?.value || '').trim(),
                paymentMethod: form.paymentMethod ? form.paymentMethod.value : AppState.selectedPaymentMethod
            });

            AppState.cart = { items: [], itemCount: 0, subtotal: 0 };
            if (AppState.user) {
                AppState.user.phone = form.buyerPhone.value.trim();
                AppState.user.shippingAddress = finalAddress;
            }
            syncHeaderState();

            // Redirect user back to the Home Page immediately on order completion
            await AppRouter.go('showcase', { slide: 0 });
            showToast(`Order ${data.order.orderNumber} completed! Confirmation emails sent.`);
            openOrderConfirmationModal(data.order, data.shopOrders || []);
        } catch (err) {
            showToast(err.message || 'Order checkout failed.', 'error');
        } finally {
            btn.disabled = false;
            btn.textContent = prevText;
        }
    };

    window.resendBuyerOrderEmail = async function resendBuyerOrderEmail(orderId) {
        try {
            const res = await ApiClient.orders.resendBuyerEmail(orderId);
            showToast(res.message || 'Order confirmation email re-sent.');
            await loadDashboardData();
            renderMarketplaceView();
            if (res.emailNotification) {
                openEmailPreviewModal(res.emailNotification, 'Your Buyer Order Confirmation Email');
            }
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    function openOrderConfirmationModal(order, shopOrders) {
        const buyerEmail = order.buyerEmailNotification || {};
        const buyerSent = buyerEmail.status === 'SENT';

        openModal(`
            <div style="padding-top:6px;">
                <span class="mp-kicker">Order Complete &bull; Confirmation Emails Sent</span>
                <h3 style="font-family:'Italiana',serif; font-size:32px; color:var(--ink); margin-bottom:8px;">Thank You! Order ${esc(order.orderNumber)} Placed</h3>
                <p style="font-size:13px; color:var(--ink-soft); margin-bottom:18px; line-height:1.6;">
                    Total Paid: <strong style="color:var(--gold-deep);">${formatMoney(order.total)}</strong> &bull;
                    Delivering to: <span style="color:var(--ink);">${esc(order.shippingAddress)}</span>
                </p>

                <!-- 1. Separate Buyer Confirmation Email -->
                <div style="padding:16px; border-radius:16px; background:rgba(166, 123, 72, 0.08); border:1px solid rgba(166, 123, 72, 0.35); margin-bottom:14px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
                        <strong style="color:var(--ink);">Your Buyer Order Confirmation Email</strong>
                        <span class="status-badge ${buyerSent ? 'sent' : buyerEmail.status === 'FAILED' ? 'failed' : 'ready'}">
                            ${buyerSent ? 'Email Sent ✓' : buyerEmail.status === 'FAILED' ? 'Delivery Issue' : 'Email Queued'}
                        </span>
                    </div>
                    <div style="font-size:12px; color:var(--ink-soft); margin-bottom:8px;">
                        Sent to your email: <strong style="color:var(--gold-deep);">${esc(buyerEmail.recipientEmail || order.buyerEmail)}</strong>
                    </div>
                    ${buyerEmail.error ? `<div style="padding:8px 10px; border-radius:10px; background:#fef2f2; border:1px solid rgba(239,68,68,0.45); color:#b91c1c; font-size:11px; margin-bottom:10px;">${esc(buyerEmail.error)}</div>` : ''}
                    ${buyerEmail.previewUrl
                ? `<a href="${esc(buyerEmail.previewUrl)}" target="_blank" rel="noopener noreferrer" class="btn-email" style="display:inline-flex; text-decoration:none; padding:7px 14px; font-size:11px;">
                                View Confirmation Email Preview &rarr;
                               </a>`
                : ''
            }
                </div>

                <!-- 2. Separate Seller Order Notification Email(s) -->
                <div style="display:flex; flex-direction:column; gap:12px; margin-bottom:20px;">
                    ${shopOrders
                .map((so) => {
                    const se = so.sellerEmailNotification || {};
                    const isSent = se.status === 'SENT';
                    return `
                                <div style="padding:16px; border-radius:16px; background:var(--bg-subtle); border:1px solid rgba(197, 159, 93, 0.28);">
                                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
                                        <strong style="color:var(--ink);">Boutique Alert: ${esc(so.shopName)} (${esc(so.subOrderNumber)})</strong>
                                        <span class="status-badge ${isSent ? 'sent' : se.status === 'FAILED' ? 'failed' : 'ready'}">
                                            ${isSent ? 'Seller Emailed ✓' : se.status === 'FAILED' ? 'Delivery Issue' : 'Alert Queued'}
                                        </span>
                                    </div>
                                    <div style="font-size:12px; color:var(--ink-muted); margin-bottom:8px;">
                                        Shop Email: <strong style="color:var(--gold-deep);">${esc(se.recipientEmail || 'Configured')}</strong> &bull;
                                        Subtotal: <strong style="color:var(--gold-deep);">${formatMoney(so.grossAmount)}</strong>
                                    </div>
                                    ${se.error ? `<div style="padding:8px 10px; border-radius:10px; background:#fef2f2; border:1px solid rgba(239,68,68,0.45); color:#b91c1c; font-size:11px; margin-bottom:10px;">${esc(se.error)}</div>` : ''}
                                    ${se.previewUrl
                            ? `<a href="${esc(se.previewUrl)}" target="_blank" rel="noopener noreferrer" class="btn-outline" style="display:inline-flex; text-decoration:none; padding:7px 14px; font-size:11px; flex:0 0 auto;">
                                                View Seller Email Preview &rarr;
                                               </a>`
                            : ''
                        }
                                </div>
                            `;
                })
                .join('')}
                </div>

                <div style="display:flex; gap:10px; flex-wrap:wrap;">
                    <button type="button" class="btn-gold" style="flex:1; padding:13px;" onclick="closeModal()">Continue on Home Page</button>
                    <button type="button" class="btn-outline" style="flex:0 0 auto; padding:13px 18px;" onclick="closeModal(); AppRouter.go('dashboard');">Track My Order</button>
                </div>
            </div>
        `);
    }

    /* ================= SELLER ACTIONS ================= */
    window.submitCreateShop = async function submitCreateShop(form) {
        const btn = form.querySelector('button[type="submit"]');
        const prev = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Launching Shop...';

        try {
            const data = await ApiClient.shops.create({
                name: form.name.value.trim(),
                categoryId: form.categoryId.value,
                origin: form.origin.value.trim(),
                contactEmail: form.contactEmail.value.trim(),
                phone: form.phone ? form.phone.value.trim() : '',
                description: form.description.value.trim(),
                specialties: form.specialties.value.trim(),
                address: form.address.value.trim(),
                banner: form.banner.value.trim()
            });
            AppState.sellerShop = data.shop;
            showToast(data.message || 'Shop created!');
            await loadDashboardData();
            syncHeaderState();
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message || 'Could not create shop.', 'error');
        } finally {
            btn.disabled = false;
            btn.textContent = prev;
        }
    };

    window.submitUpdateShop = async function submitUpdateShop(form) {
        const btn = form.querySelector('button[type="submit"]');
        const prev = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Saving Changes...';

        try {
            const data = await ApiClient.shops.updateMe({
                name: form.name.value.trim(),
                categoryId: form.categoryId.value,
                origin: form.origin.value.trim(),
                contactEmail: form.contactEmail.value.trim(),
                phone: form.phone ? form.phone.value.trim() : '',
                description: form.description.value.trim(),
                specialties: form.specialties.value.trim(),
                address: form.address.value.trim(),
                banner: form.banner.value.trim()
            });
            AppState.sellerShop = data.shop;
            showToast(data.message || 'Shop settings saved.');
            await loadDashboardData();
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message || 'Update failed.', 'error');
        } finally {
            btn.disabled = false;
            btn.textContent = prev;
        }
    };

    window.openProductFormModal = function openProductFormModal(productId = null) {
        const existing = productId ? AppState.sellerProducts.find((p) => p.id === productId) : null;
        const cats = AppState.productCategories;
        const metals = AppState.supportedMetals.length
            ? AppState.supportedMetals
            : ['18K Yellow Gold', '18K White Gold', '18K Rose Gold', 'Platinum', 'Silver 925'];

        openModal(`
            <form onsubmit="event.preventDefault(); submitProductForm(this, '${existing ? esc(existing.id) : ''}');" style="padding-top:6px;">
                <span class="mp-kicker">${esc(AppState.sellerShop?.name || 'Seller Inventory')}</span>
                <h3 style="font-family:'Italiana',serif; font-size:30px; color:var(--ink); margin-bottom:18px;">
                    ${existing ? 'Edit Jewelry Piece' : 'Publish New Jewelry Piece'}
                </h3>
                <div class="field-group">
                    <label class="field-label">Piece Title *</label>
                    <input type="text" name="title" required value="${esc(existing?.title || '')}" placeholder="Royal Swat Emerald Ring" class="luxury-input" style="width:100%;">
                </div>
                <div class="grid-2">
                    <div class="field-group">
                        <label class="field-label">Price (USD) *</label>
                        <input type="number" name="price" required min="1" step="0.01" value="${esc(existing?.price || '')}" placeholder="9500" class="luxury-input" style="width:100%;">
                    </div>
                    <div class="field-group">
                        <label class="field-label">Stock Quantity *</label>
                        <input type="number" name="stock" required min="0" step="1" value="${esc(existing?.stock ?? 3)}" class="luxury-input" style="width:100%;">
                    </div>
                </div>
                <div class="grid-2">
                    <div class="field-group">
                        <label class="field-label">Product Category *</label>
                        <select name="categoryId" required class="luxury-select" style="width:100%;">
                            ${cats
                .map(
                    (c) =>
                        `<option value="${esc(c.id)}" ${existing?.categoryId === c.id ? 'selected' : ''}>${esc(c.name)} — ${esc(c.label)}</option>`
                )
                .join('')}
                        </select>
                    </div>
                    <div class="field-group">
                        <label class="field-label">Metal *</label>
                        <select name="metal" required class="luxury-select" style="width:100%;">
                            ${metals
                .map(
                    (m) =>
                        `<option value="${esc(m)}" ${existing?.metal === m ? 'selected' : ''}>${esc(m)}</option>`
                )
                .join('')}
                        </select>
                    </div>
                </div>
                <div class="grid-2">
                    <div class="field-group">
                        <label class="field-label">Carat / Weight *</label>
                        <input type="text" name="carat" required value="${esc(existing?.carat || '')}" placeholder="2.5 ct" class="luxury-input" style="width:100%;">
                    </div>
                    <div class="field-group">
                        <label class="field-label">Certificate / Hallmark</label>
                        <input type="text" name="hallmark" value="${esc(existing?.hallmark || '')}" placeholder="GIA-8841209 (auto if blank)" class="luxury-input" style="width:100%;">
                    </div>
                </div>
                ${renderImageUploadField({ name: 'image', label: 'Product Image (Upload or URL)', value: existing?.image || '', folder: 'products' })}
                <div class="field-group">
                    <label class="field-label">Description *</label>
                    <textarea name="description" rows="3" required class="luxury-input" style="width:100%;" placeholder="Describe gemstone origin, cut, clarity, and metalwork...">${esc(existing?.description || '')}</textarea>
                </div>
                <button type="submit" class="btn-gold" style="width:100%; padding:13px;">
                    ${existing ? 'Save Piece Updates' : 'Publish Masterpiece'}
                </button>
            </form>
        `);
    };

    window.submitProductForm = async function submitProductForm(form, productId) {
        const payload = {
            title: form.title.value.trim(),
            price: Number(form.price.value),
            stock: parseInt(form.stock.value, 10),
            categoryId: form.categoryId.value,
            metal: form.metal.value,
            carat: form.carat.value.trim(),
            hallmark: form.hallmark.value.trim(),
            image: form.image.value.trim(),
            description: form.description.value.trim()
        };
        try {
            if (productId) {
                await ApiClient.products.update(productId, payload);
                showToast('Piece updated successfully.');
            } else {
                await ApiClient.products.create(payload);
                showToast('New piece published to your shop!');
            }
            closeModal();
            await loadDashboardData();
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message || 'Could not save product.', 'error');
        }
    };

    window.deleteSellerProduct = async function deleteSellerProduct(productId, title) {
        if (!window.confirm(`Remove "${title}" from your shop inventory?`)) return;
        try {
            await ApiClient.products.remove(productId);
            showToast('Piece removed from your shop.');
            await loadDashboardData();
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    window.updateSellerOrderStatus = async function updateSellerOrderStatus(subOrderId, status) {
        try {
            const res = await ApiClient.orders.updateShopOrderStatus(subOrderId, status);
            showToast(res.message || 'Order status updated.');
            await loadDashboardData();
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    window.resendSellerOrderEmail = async function resendSellerOrderEmail(subOrderId) {
        try {
            const res = await ApiClient.orders.resendSellerEmail(subOrderId);
            showToast(res.message || 'Order email notification re-sent.');
            await loadDashboardData();
            renderMarketplaceView();
            if (res.emailNotification) {
                openEmailPreviewModal(res.emailNotification, 'Shop Order Alert Email');
            }
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    window.sendTestEmail = async function sendTestEmail() {
        try {
            const res = await ApiClient.notifications.testEmail();
            showToast(res.message || 'Test email sent.');
            await loadDashboardData();
            renderMarketplaceView();
            if (res.dispatch) {
                openEmailPreviewModal(res.dispatch, 'Email Delivery Check');
            }
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    window.openEmailPreviewModal = function openEmailPreviewModal(em, heading = 'Order Confirmation Email') {
        const status = em.status || em.deliveryStatus || 'SENT';
        openModal(`
            <div style="padding-top:6px;">
                <span class="mp-kicker">Email Delivery Details</span>
                <h3 style="font-family:'Italiana',serif; font-size:28px; color:var(--ink); margin-bottom:10px;">${esc(heading)}</h3>
                <div style="display:flex; flex-wrap:wrap; gap:10px; align-items:center; margin-bottom:14px; font-size:12px; color:var(--ink-soft);">
                    <span>To: <strong style="color:var(--gold-deep);">${esc(em.recipientEmail || '')}</strong></span>
                    ${em.subject ? `<span>&bull; Subject: <strong>${esc(em.subject)}</strong></span>` : ''}
                    <span class="status-badge ${status === 'SENT' ? 'sent' : status === 'FAILED' ? 'failed' : 'ready'}">${esc(status)}</span>
                </div>
                ${em.error ? `<div style="padding:10px 12px; border-radius:10px; background:#fef2f2; border:1px solid rgba(239,68,68,0.5); color:#b91c1c; font-size:12px; margin-bottom:12px;">${esc(em.error)}</div>` : ''}
                ${em.message ? `<pre class="email-preview-box">${esc(em.message)}</pre>` : ''}
                <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:16px;">
                    ${em.previewUrl
                ? `<a href="${esc(em.previewUrl)}" target="_blank" rel="noopener noreferrer" class="btn-email" style="text-decoration:none; flex:1; justify-content:center;">Open Email Preview &rarr;</a>`
                : ''
            }
                    <button type="button" class="btn-outline" onclick="closeModal()">Close</button>
                </div>
            </div>
        `);
    };

    window.markAllNotificationsRead = async function markAllNotificationsRead() {
        try {
            await ApiClient.notifications.markAllRead();
            AppState.unreadNotifications = 0;
            AppState.notifications.forEach((n) => (n.read = true));
            syncHeaderState();
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    /* ================= PROFILE & PASSWORD SECURITY ================= */
    window.submitProfileUpdate = async function submitProfileUpdate(form) {
        try {
            const data = await ApiClient.auth.updateProfile({
                name: form.name.value.trim(),
                phone: form.phone ? form.phone.value.trim() : undefined,
                shippingAddress: form.shippingAddress ? form.shippingAddress.value.trim() : undefined
            });
            applySessionData(data);
            showToast(data.message || 'Profile updated successfully.');
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    window.submitPasswordChange = async function submitPasswordChange(form) {
        if (form.newPassword.value !== form.confirmPassword.value) {
            showToast('New passwords do not match.', 'error');
            return;
        }
        try {
            const res = await ApiClient.auth.changePassword({
                currentPassword: form.currentPassword.value,
                newPassword: form.newPassword.value,
                confirmPassword: form.confirmPassword.value
            });
            form.reset();
            showToast(res.message || 'Password changed securely.');
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    /* ================= ADMIN ACTIONS (SHOPS, PRODUCTS, CATEGORIES, USERS) ================= */
    window.adminSetShopStatus = async function adminSetShopStatus(shopId, status) {
        try {
            const res = await ApiClient.shops.setStatus(shopId, status);
            showToast(res.message || 'Shop status updated.');
            await loadDashboardData();
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    window.openAdminEditShopModal = function openAdminEditShopModal(shopId) {
        const shop = (AppState.adminOverview?.shops || []).find((s) => s.id === shopId);
        if (!shop) return;
        const shopCats = AppState.adminCategories.filter((c) => c.type === 'SHOP');

        openModal(`
            <form onsubmit="event.preventDefault(); adminSubmitEditShop(this, '${esc(shop.id)}');" style="padding-top:6px;">
                <span class="mp-kicker">Admin Shop Management</span>
                <h3 style="font-family:'Italiana',serif; font-size:30px; color:var(--ink); margin-bottom:16px;">Edit Shop: ${esc(shop.name)}</h3>
                <div class="grid-2">
                    <div class="field-group">
                        <label class="field-label">Shop Name *</label>
                        <input type="text" name="name" required value="${esc(shop.name)}" class="luxury-input" style="width:100%;">
                    </div>
                    <div class="field-group">
                        <label class="field-label">Shop Category *</label>
                        <select name="categoryId" required class="luxury-select" style="width:100%;">
                            ${shopCats
                .map(
                    (c) =>
                        `<option value="${esc(c.id)}" ${shop.categoryId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`
                )
                .join('')}
                        </select>
                    </div>
                </div>
                <div class="grid-2">
                    <div class="field-group">
                        <label class="field-label">Origin City *</label>
                        <input type="text" name="origin" required value="${esc(shop.origin || '')}" class="luxury-input" style="width:100%;">
                    </div>
                    <div class="field-group">
                        <label class="field-label">Shop Status *</label>
                        <select name="status" class="luxury-select" style="width:100%;">
                            ${['VERIFIED', 'PENDING_REVIEW', 'SUSPENDED']
                .map((st) => `<option value="${st}" ${shop.status === st ? 'selected' : ''}>${st}</option>`)
                .join('')}
                        </select>
                    </div>
                </div>
                <div class="grid-2">
                    <div class="field-group">
                        <label class="field-label" style="color:var(--gold-deep);">Order Alert Email *</label>
                        <input type="email" name="contactEmail" required value="${esc(shop.contactEmail || '')}" class="luxury-input" style="width:100%;">
                    </div>
                    <div class="field-group">
                        <label class="field-label">Contact Phone (Optional)</label>
                        <input type="tel" name="phone" value="${esc(shop.phone || '')}" placeholder="+923001234567" class="luxury-input" style="width:100%;">
                    </div>
                </div>
                <div class="field-group">
                    <label class="field-label">Description *</label>
                    <textarea name="description" rows="3" required class="luxury-input" style="width:100%;">${esc(shop.description || '')}</textarea>
                </div>
                <div class="grid-2">
                    <div class="field-group">
                        <label class="field-label">Specialties (comma-separated)</label>
                        <input type="text" name="specialties" value="${esc((shop.specialties || []).join(', '))}" class="luxury-input" style="width:100%;">
                    </div>
                    <div class="field-group">
                        <label class="field-label">Address</label>
                        <input type="text" name="address" value="${esc(shop.address || '')}" class="luxury-input" style="width:100%;">
                    </div>
                </div>
                ${renderImageUploadField({ name: 'banner', label: 'Shop Banner Image (Upload or URL)', value: shop.banner || '', folder: 'shops' })}
                <button type="submit" class="btn-gold" style="width:100%; padding:13px;">Save Shop Changes</button>
            </form>
        `);
    };

    window.adminSubmitEditShop = async function adminSubmitEditShop(form, shopId) {
        try {
            const res = await ApiClient.admin.updateShop(shopId, {
                name: form.name.value.trim(),
                categoryId: form.categoryId.value,
                origin: form.origin.value.trim(),
                status: form.status.value,
                contactEmail: form.contactEmail.value.trim(),
                phone: form.phone.value.trim(),
                description: form.description.value.trim(),
                specialties: form.specialties.value.trim(),
                address: form.address.value.trim(),
                banner: form.banner.value.trim()
            });
            closeModal();
            showToast(res.message || 'Shop updated.');
            await loadDashboardData();
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    window.adminDeleteShop = async function adminDeleteShop(shopId, shopName, productCount) {
        const msg =
            productCount > 0
                ? `Permanently delete shop "${shopName}" AND its ${productCount} product(s)? This cannot be undone.`
                : `Permanently delete shop "${shopName}"? This cannot be undone.`;
        if (!window.confirm(msg)) return;
        try {
            const res = await ApiClient.admin.deleteShop(shopId);
            showToast(res.message || 'Shop deleted.');
            await Promise.all([loadCategoriesAndMetals(), loadDashboardData()]);
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    window.openAdminEditProductModal = function openAdminEditProductModal(productId) {
        const p = AppState.adminProducts.find((item) => item.id === productId);
        if (!p) return;
        const prodCats = AppState.adminCategories.filter((c) => c.type === 'PRODUCT');
        const allShops = AppState.adminOverview?.shops || [];
        const metals = AppState.supportedMetals.length
            ? AppState.supportedMetals
            : ['18K Yellow Gold', '18K White Gold', '18K Rose Gold', 'Platinum', 'Silver 925'];

        openModal(`
            <form onsubmit="event.preventDefault(); adminSubmitEditProduct(this, '${esc(p.id)}');" style="padding-top:6px;">
                <span class="mp-kicker">Admin Catalog Control</span>
                <h3 style="font-family:'Italiana',serif; font-size:30px; color:var(--ink); margin-bottom:16px;">Edit Product</h3>
                <div class="field-group">
                    <label class="field-label">Product Title *</label>
                    <input type="text" name="title" required value="${esc(p.title)}" class="luxury-input" style="width:100%;">
                </div>
                <div class="grid-2">
                    <div class="field-group">
                        <label class="field-label">Assigned Shop *</label>
                        <select name="shopId" required class="luxury-select" style="width:100%;">
                            ${allShops
                .map(
                    (s) =>
                        `<option value="${esc(s.id)}" ${p.shopId === s.id ? 'selected' : ''}>${esc(s.name)}</option>`
                )
                .join('')}
                        </select>
                    </div>
                    <div class="field-group">
                        <label class="field-label">Product Category *</label>
                        <select name="categoryId" required class="luxury-select" style="width:100%;">
                            ${prodCats
                .map(
                    (c) =>
                        `<option value="${esc(c.id)}" ${p.categoryId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`
                )
                .join('')}
                        </select>
                    </div>
                </div>
                <div class="grid-3">
                    <div class="field-group">
                        <label class="field-label">Price (USD) *</label>
                        <input type="number" name="price" required min="1" step="0.01" value="${esc(p.price)}" class="luxury-input" style="width:100%;">
                    </div>
                    <div class="field-group">
                        <label class="field-label">Stock *</label>
                        <input type="number" name="stock" required min="0" step="1" value="${esc(p.stock)}" class="luxury-input" style="width:100%;">
                    </div>
                    <div class="field-group">
                        <label class="field-label">Moderation Status *</label>
                        <select name="status" class="luxury-select" style="width:100%;">
                            ${['APPROVED', 'FLAGGED', 'DELISTED']
                .map((st) => `<option value="${st}" ${p.status === st ? 'selected' : ''}>${st}</option>`)
                .join('')}
                        </select>
                    </div>
                </div>
                <div class="grid-3">
                    <div class="field-group">
                        <label class="field-label">Metal *</label>
                        <select name="metal" required class="luxury-select" style="width:100%;">
                            ${[...new Set([...metals, p.metal])]
                .filter(Boolean)
                .map((m) => `<option value="${esc(m)}" ${p.metal === m ? 'selected' : ''}>${esc(m)}</option>`)
                .join('')}
                        </select>
                    </div>
                    <div class="field-group">
                        <label class="field-label">Carat *</label>
                        <input type="text" name="carat" required value="${esc(p.carat)}" class="luxury-input" style="width:100%;">
                    </div>
                    <div class="field-group">
                        <label class="field-label">Hallmark *</label>
                        <input type="text" name="hallmark" required value="${esc(p.hallmark)}" class="luxury-input" style="width:100%;">
                    </div>
                </div>
                ${renderImageUploadField({ name: 'image', label: 'Product Image (Upload or URL)', value: p.image || '', folder: 'products' })}
                <div class="field-group">
                    <label class="field-label">Description *</label>
                    <textarea name="description" rows="3" required class="luxury-input" style="width:100%;">${esc(p.description || '')}</textarea>
                </div>
                <button type="submit" class="btn-gold" style="width:100%; padding:13px;">Save Product Updates</button>
            </form>
        `);
    };

    window.adminSubmitEditProduct = async function adminSubmitEditProduct(form, productId) {
        try {
            const res = await ApiClient.products.update(productId, {
                title: form.title.value.trim(),
                shopId: form.shopId.value,
                categoryId: form.categoryId.value,
                price: Number(form.price.value),
                stock: parseInt(form.stock.value, 10),
                status: form.status.value,
                metal: form.metal.value,
                carat: form.carat.value.trim(),
                hallmark: form.hallmark.value.trim(),
                image: form.image.value.trim(),
                description: form.description.value.trim()
            });
            closeModal();
            showToast(res.message || 'Product updated.');
            await loadDashboardData();
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    window.adminDeleteProduct = async function adminDeleteProduct(productId, title) {
        if (!window.confirm(`Permanently delete product "${title}"?`)) return;
        try {
            const res = await ApiClient.products.remove(productId);
            showToast(res.message || 'Product deleted.');
            await loadDashboardData();
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    window.adminCreateCategory = async function adminCreateCategory(form) {
        try {
            await ApiClient.categories.create({
                name: form.name.value.trim(),
                type: form.type.value,
                label: form.label.value.trim() || form.name.value.trim(),
                subtitle: form.subtitle.value.trim(),
                image: form.image.value.trim()
            });
            form.reset();
            showToast('Category created successfully.');
            await Promise.all([loadCategoriesAndMetals(), loadDashboardData()]);
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    window.openAdminEditCategoryModal = function openAdminEditCategoryModal(catId) {
        const cat = AppState.adminCategories.find((c) => c.id === catId);
        if (!cat) return;

        openModal(`
            <form onsubmit="event.preventDefault(); adminSubmitEditCategory(this, '${esc(cat.id)}');" style="padding-top:6px;">
                <span class="mp-kicker">Edit ${esc(cat.type)} Category</span>
                <h3 style="font-family:'Italiana',serif; font-size:30px; color:var(--ink); margin-bottom:16px;">${esc(cat.name)}</h3>
                <div class="grid-2">
                    <div class="field-group">
                        <label class="field-label">Category Name *</label>
                        <input type="text" name="name" required value="${esc(cat.name)}" class="luxury-input" style="width:100%;">
                    </div>
                    <div class="field-group">
                        <label class="field-label">Display Label</label>
                        <input type="text" name="label" value="${esc(cat.label || '')}" class="luxury-input" style="width:100%;">
                    </div>
                </div>
                <div class="field-group">
                    <label class="field-label">Subtitle</label>
                    <input type="text" name="subtitle" value="${esc(cat.subtitle || '')}" class="luxury-input" style="width:100%;">
                </div>
                ${renderImageUploadField({ name: 'image', label: 'Category Cover Image (Upload or URL)', value: cat.image || '', folder: 'categories' })}
                <div class="field-group">
                    <label class="field-label">Sort Order</label>
                    <input type="number" name="sortOrder" value="${esc(cat.sortOrder ?? 0)}" class="luxury-input" style="width:100%;">
                </div>
                <button type="submit" class="btn-gold" style="width:100%; padding:13px;">Save Category Changes</button>
            </form>
        `);
    };

    window.adminSubmitEditCategory = async function adminSubmitEditCategory(form, catId) {
        try {
            const res = await ApiClient.categories.update(catId, {
                name: form.name.value.trim(),
                label: form.label.value.trim(),
                subtitle: form.subtitle.value.trim(),
                image: form.image.value.trim(),
                sortOrder: Number(form.sortOrder.value)
            });
            closeModal();
            showToast(res.message || 'Category updated.');
            await Promise.all([loadCategoriesAndMetals(), loadDashboardData()]);
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    window.adminToggleCategory = async function adminToggleCategory(catId, isActive) {
        try {
            await ApiClient.categories.update(catId, { isActive });
            showToast(`Category ${isActive ? 'activated' : 'archived'}.`);
            await Promise.all([loadCategoriesAndMetals(), loadDashboardData()]);
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    window.openAdminDeleteCategoryModal = function openAdminDeleteCategoryModal(catId) {
        const cat = AppState.adminCategories.find((c) => c.id === catId);
        if (!cat) return;
        const peers = AppState.adminCategories.filter((c) => c.type === cat.type && c.id !== cat.id && c.isActive);

        openModal(`
            <form onsubmit="event.preventDefault(); adminConfirmDeleteCategory(this, '${esc(cat.id)}');" style="padding-top:6px;">
                <span class="mp-kicker" style="color:#b91c1c;">Delete Category</span>
                <h3 style="font-family:'Italiana',serif; font-size:30px; color:var(--ink); margin-bottom:10px;">Delete "${esc(cat.name)}"?</h3>
                <p style="font-size:13px; color:var(--ink-soft); margin-bottom:16px; line-height:1.6;">
                    This ${esc(cat.type)} category currently has <strong>${cat.itemCount || 0}</strong> linked item(s).
                    ${cat.itemCount > 0 ? 'You may optionally migrate those items to another category before permanent deletion.' : 'It can be safely deleted.'}
                </p>
                ${cat.itemCount > 0 && peers.length > 0
                ? `
                    <div class="field-group">
                        <label class="field-label">Reassign Linked Items To (Recommended)</label>
                        <select name="reassignTo" class="luxury-select" style="width:100%;">
                            ${peers.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}
                            <option value="">Do not reassign (delete category only)</option>
                        </select>
                    </div>
                `
                : '<input type="hidden" name="reassignTo" value="">'
            }
                <div style="display:flex; gap:10px; margin-top:16px;">
                    <button type="submit" class="btn-outline" style="flex:1; border-color:rgba(239,68,68,0.65); color:#b91c1c; background:#fef2f2; padding:13px;">Delete Permanently</button>
                    <button type="button" class="btn-outline" style="flex:0 0 auto; padding:13px 18px;" onclick="closeModal()">Cancel</button>
                </div>
            </form>
        `);
    };

    window.adminConfirmDeleteCategory = async function adminConfirmDeleteCategory(form, catId) {
        try {
            const reassignTo = form.reassignTo ? form.reassignTo.value : '';
            const res = await ApiClient.categories.remove(catId, reassignTo);
            closeModal();
            showToast(res.message || 'Category deleted.');
            await Promise.all([loadCategoriesAndMetals(), loadDashboardData()]);
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    /* ================= ADMIN USER MANAGEMENT ACTIONS ================= */
    window.openAdminCreateUserModal = function openAdminCreateUserModal() {
        openModal(`
            <form onsubmit="event.preventDefault(); adminSubmitCreateUser(this);" style="padding-top:6px;">
                <span class="mp-kicker">User Management</span>
                <h3 style="font-family:'Italiana',serif; font-size:30px; color:var(--ink); margin-bottom:16px;">Create Admin / User Account</h3>
                <div class="grid-2">
                    <div class="field-group">
                        <label class="field-label">Full Name *</label>
                        <input type="text" name="name" required minlength="2" placeholder="Full Name" class="luxury-input" style="width:100%;">
                    </div>
                    <div class="field-group">
                        <label class="field-label">Role *</label>
                        <select name="role" class="luxury-select" style="width:100%;">
                            <option value="ADMIN">ADMIN (Full Platform Control)</option>
                            <option value="SELLER">SELLER (Shop Owner)</option>
                            <option value="BUYER">BUYER (Customer)</option>
                        </select>
                    </div>
                </div>
                <div class="grid-2">
                    <div class="field-group">
                        <label class="field-label">Email Address *</label>
                        <input type="email" name="email" required placeholder="admin2@eternelle.com" class="luxury-input" style="width:100%;">
                    </div>
                    <div class="field-group">
                        <label class="field-label">Phone Number (Optional)</label>
                        <input type="tel" name="phone" placeholder="+923001234567" class="luxury-input" style="width:100%;">
                    </div>
                </div>
                <div class="field-group">
                    <label class="field-label">Strong Password * (8+ chars, A-Z, a-z, 0-9, !@#$)</label>
                    <input type="password" name="password" required minlength="8" placeholder="Admin@Strong1" class="luxury-input" style="width:100%;">
                </div>
                <button type="submit" class="btn-gold" style="width:100%; padding:13px;">Create Account</button>
            </form>
        `);
    };

    window.adminSubmitCreateUser = async function adminSubmitCreateUser(form) {
        try {
            const res = await ApiClient.admin.createUser({
                name: form.name.value.trim(),
                email: form.email.value.trim(),
                role: form.role.value,
                phone: form.phone.value.trim(),
                password: form.password.value
            });
            closeModal();
            showToast(res.message || 'User created.');
            await loadDashboardData();
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    window.openAdminEditUserModal = function openAdminEditUserModal(userId) {
        const u = AppState.adminUsers.find((item) => item.id === userId);
        if (!u) return;
        const isSelf = u.id === AppState.user.id;

        openModal(`
            <form onsubmit="event.preventDefault(); adminSubmitEditUser(this, '${esc(u.id)}');" style="padding-top:6px;">
                <span class="mp-kicker">Edit User Profile &amp; Permissions</span>
                <h3 style="font-family:'Italiana',serif; font-size:30px; color:var(--ink); margin-bottom:16px;">${esc(u.name)}</h3>
                <div class="grid-2">
                    <div class="field-group">
                        <label class="field-label">Full Name *</label>
                        <input type="text" name="name" required value="${esc(u.name)}" class="luxury-input" style="width:100%;">
                    </div>
                    <div class="field-group">
                        <label class="field-label">Email Address *</label>
                        <input type="email" name="email" required value="${esc(u.email)}" class="luxury-input" style="width:100%;">
                    </div>
                </div>
                <div class="grid-2">
                    <div class="field-group">
                        <label class="field-label">Account Role *</label>
                        <select name="role" class="luxury-select" style="width:100%;" ${isSelf ? 'disabled' : ''}>
                            ${['BUYER', 'SELLER', 'ADMIN']
                .map((r) => `<option value="${r}" ${u.role === r ? 'selected' : ''}>${r}</option>`)
                .join('')}
                        </select>
                        ${isSelf ? `<input type="hidden" name="role" value="${esc(u.role)}">` : ''}
                    </div>
                    <div class="field-group">
                        <label class="field-label">Account Status *</label>
                        <select name="status" class="luxury-select" style="width:100%;" ${isSelf ? 'disabled' : ''}>
                            ${['ACTIVE', 'SUSPENDED', 'BANNED']
                .map((s) => `<option value="${s}" ${u.status === s ? 'selected' : ''}>${s}</option>`)
                .join('')}
                        </select>
                        ${isSelf ? `<input type="hidden" name="status" value="${esc(u.status)}">` : ''}
                    </div>
                </div>
                <div class="field-group">
                    <label class="field-label">Phone</label>
                    <input type="tel" name="phone" value="${esc(u.phone || '')}" placeholder="+923001234567" class="luxury-input" style="width:100%;">
                </div>
                <div class="field-group">
                    <label class="field-label">Ban Reason (Used if status is BANNED)</label>
                    <input type="text" name="banReason" value="${esc(u.banReason || '')}" placeholder="Optional reason shown to banned user" class="luxury-input" style="width:100%;">
                </div>
                <button type="submit" class="btn-gold" style="width:100%; padding:13px;">Save User Changes</button>
            </form>
        `);
    };

    window.adminSubmitEditUser = async function adminSubmitEditUser(form, userId) {
        try {
            const res = await ApiClient.admin.updateUser(userId, {
                name: form.name.value.trim(),
                email: form.email.value.trim(),
                role: form.role.value,
                status: form.status.value,
                phone: form.phone.value.trim(),
                banReason: form.banReason.value.trim()
            });
            closeModal();
            showToast(res.message || 'User updated.');
            await loadDashboardData();
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    window.adminChangeUserRole = async function adminChangeUserRole(userId, name, nextRole) {
        const actionLabel = nextRole === 'ADMIN' ? `Promote "${name}" to ADMIN with full platform access?` : `Change "${name}"'s role to ${nextRole}?`;
        if (!window.confirm(actionLabel)) return;
        try {
            const res = await ApiClient.admin.setUserRole(userId, nextRole);
            showToast(res.message || `Role updated to ${nextRole}.`);
            await loadDashboardData();
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    window.openAdminBanUserModal = function openAdminBanUserModal(userId, name) {
        openModal(`
            <form onsubmit="event.preventDefault(); adminSubmitBanUser(this, '${esc(userId)}');" style="padding-top:6px;">
                <span class="mp-kicker" style="color:#b91c1c;">Account Ban</span>
                <h3 style="font-family:'Italiana',serif; font-size:30px; color:var(--ink); margin-bottom:10px;">Ban "${esc(name)}"?</h3>
                <p style="font-size:13px; color:var(--ink-soft); margin-bottom:16px; line-height:1.6;">
                    Banning immediately revokes all active login sessions, blocks future sign-ins, and suspends their shop (if they are a Seller).
                </p>
                <div class="field-group">
                    <label class="field-label">Ban Reason *</label>
                    <input type="text" name="banReason" required placeholder="e.g. Fraudulent listings / Policy violation" class="luxury-input" style="width:100%;">
                </div>
                <div style="display:flex; gap:10px; margin-top:16px;">
                    <button type="submit" class="btn-outline" style="flex:1; border-color:rgba(239,68,68,0.65); color:#b91c1c; background:#fef2f2; padding:13px;">Confirm Ban</button>
                    <button type="button" class="btn-outline" style="flex:0 0 auto; padding:13px 18px;" onclick="closeModal()">Cancel</button>
                </div>
            </form>
        `);
    };

    window.adminSubmitBanUser = async function adminSubmitBanUser(form, userId) {
        try {
            const res = await ApiClient.admin.setUserStatus(userId, 'BANNED', form.banReason.value.trim());
            closeModal();
            showToast(res.message || 'User banned.');
            await loadDashboardData();
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    window.adminSetUserStatus = async function adminSetUserStatus(userId, status) {
        try {
            const res = await ApiClient.admin.setUserStatus(userId, status);
            showToast(res.message || 'User status updated.');
            await loadDashboardData();
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    window.adminDeleteUser = async function adminDeleteUser(userId, name, shopName) {
        const msg = shopName
            ? `Permanently delete user "${name}" AND their shop "${shopName}" (including all its products)? This cannot be undone.`
            : `Permanently delete user "${name}"? This cannot be undone.`;
        if (!window.confirm(msg)) return;
        try {
            const res = await ApiClient.admin.deleteUser(userId);
            showToast(res.message || 'User deleted.');
            await loadDashboardData();
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    window.adminSaveSettings = async function adminSaveSettings(form) {
        try {
            const res = await ApiClient.admin.updateSettings({
                commissionRate: Number(form.commissionRate.value),
                listingFee: Number(form.listingFee.value)
            });
            showToast(res.message || 'Settings updated.');
            await loadDashboardData();
            renderMarketplaceView();
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    /* ================= PRODUCT & MOBILE MODALS ================= */
    window.openMobileNavModal = function openMobileNavModal() {
        const user = AppState.user;
        openModal(`
            <div style="display:flex; flex-direction:column; gap:12px; padding-top:12px;">
                <span class="mp-kicker">Navigation</span>
                <button type="button" class="btn-outline" onclick="closeModal(); AppRouter.go('showcase', { slide: 0 });">3D Showcase</button>
                <button type="button" class="btn-outline" onclick="closeModal(); AppRouter.go('categories');">Product Categories</button>
                <button type="button" class="btn-outline" onclick="closeModal(); AppRouter.go('shops');">Shops &amp; Ateliers</button>
                ${user
                ? `<button type="button" class="btn-outline" onclick="closeModal(); AppRouter.go('dashboard');">${esc(user.name)} (${esc(user.role)})</button>`
                : `<button type="button" class="btn-outline" onclick="closeModal(); AppRouter.go('auth');">Sign In / Create Account</button>`
            }
                ${!user || user.role === 'BUYER'
                ? `<button type="button" class="btn-gold" onclick="closeModal(); AppRouter.go('cart');">Shopping Bag (${AppState.cart.itemCount})</button>`
                : ''
            }
            </div>
        `);
    };

    window.openProductModal = function openProductModal(productId) {
        const p =
            AppState.products.find((item) => item.id === productId) ||
            AppState.sellerProducts.find((item) => item.id === productId);
        if (!p) return;
        const canBuy = !AppState.user || AppState.user.role === 'BUYER';
        openModal(`
            <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap:24px; align-items:center;">
                <img src="${esc(p.image)}" onerror="this.src=JEWELRY_FALLBACK_SVG" alt="${esc(p.title)}" style="width:100%; border-radius:18px; aspect-ratio:1/1; object-fit:cover; border:1px solid rgba(166,123,72,0.3);">
                <div>
                    <span class="mp-kicker">${esc(p.shopName)} &bull; ${esc(p.categoryName)}</span>
                    <h3 style="font-family:'Italiana',serif; font-size:32px; color:var(--ink); line-height:1.1; margin-bottom:10px;">${esc(p.title)}</h3>
                    <div style="font-size:22px; color:var(--gold-deep); font-weight:600; margin-bottom:14px;">${formatMoney(p.price)}</div>
                    <p style="font-size:13px; color:var(--ink-soft); line-height:1.7; margin-bottom:16px;">${esc(p.description)}</p>
                    <div style="font-size:12px; color:var(--ink-muted); border-top:1px solid var(--border-hairline); border-bottom:1px solid var(--border-hairline); padding:10px 0; margin-bottom:18px;">
                        Metal: <strong style="color:var(--ink);">${esc(p.metal)}</strong> &bull;
                        Carat: <strong style="color:var(--ink);">${esc(p.carat)}</strong> &bull;
                        Report: <strong style="color:var(--gold-deep);">${esc(p.hallmark)}</strong> &bull;
                        Stock: <strong style="color:${p.stock > 0 ? '#86efac' : '#fca5a5'};">${p.stock}</strong>
                    </div>
                    ${canBuy
                ? `<button type="button" class="btn-gold" style="width:100%; padding:13px;" ${p.stock <= 0 ? 'disabled' : ''} onclick="addToBag('${esc(p.id)}'); closeModal();">
                                ${p.stock > 0 ? 'Add to Shopping Bag' : 'Out of Stock'}
                               </button>`
                : `<div style="font-size:12px; color:var(--ink-muted); text-align:center; padding:10px; border-radius:12px; background:var(--bg-subtle);">Signed in as ${esc(AppState.user.role)} — switch to a Buyer account to purchase pieces.</div>`
            }
                </div>
            </div>
        `);
    };

    /* ================= VIEW RENDERERS ================= */
    function renderMarketplaceView() {
        const overlay = document.getElementById('marketplace-overlay');
        if (!overlay) return;

        const active = document.activeElement;
        const focusableSearchIds = [
            'catalog-search-input',
            'admin-shop-search',
            'admin-product-search',
            'admin-user-search'
        ];
        const restoreId = active && focusableSearchIds.includes(active.id) ? active.id : null;
        const cursorPos = restoreId ? active.selectionStart : null;

        if (AppState.loading && AppState.route !== 'auth') {
            overlay.innerHTML = `
                <div class="mp-container">
                    <div class="panel-card" style="text-align:center; padding:72px 24px;">
                        <div class="spinner-gold"></div>
                        <p style="color:var(--gold-deep); font-size:13px; letter-spacing:2px; text-transform:uppercase; margin-top:14px;">Curating your collection...</p>
                    </div>
                </div>
            `;
            return;
        }

        let viewHtml = '';
        if (AppState.route === 'categories') viewHtml = renderProductCategoriesView();
        else if (AppState.route === 'product-detail') viewHtml = renderProductDetailView();
        else if (AppState.route === 'shops') viewHtml = renderShopsCategoriesView();
        else if (AppState.route === 'auth') viewHtml = renderAuthView();
        else if (AppState.route === 'cart') viewHtml = renderCartView();
        else if (AppState.route === 'checkout') viewHtml = renderCheckoutView();
        else if (AppState.route === 'dashboard') viewHtml = renderDashboardView();

        overlay.innerHTML = `${viewHtml}${renderSiteFooter()}`;

        if (restoreId) {
            const input = document.getElementById(restoreId);
            if (input) {
                input.focus();
                if (cursorPos !== null) input.setSelectionRange(cursorPos, cursorPos);
            }
        }
    }
    window.renderMarketplaceView = renderMarketplaceView;

    function renderProductCategoriesView() {
        const cats = AppState.productCategories;
        const shops = AppState.shops;
        const products = AppState.products;
        const metals = ['All Metals', ...(AppState.supportedMetals || [])];
        const activeShop = shops.find((s) => s.slug === AppState.selectedShopSlug);
        const canBuy = !AppState.user || AppState.user.role === 'BUYER';

        return `
            <div class="mp-container">
                <div class="mp-header">
                    <div>
                        <span class="mp-kicker">${activeShop ? `${esc(activeShop.name)} Collection` : 'Haute Joaillerie Collection'}</span>
                        <h1 class="mp-title">${activeShop ? esc(activeShop.name) : 'Product Categories'}</h1>
                        <p class="mp-subtitle">
                            ${activeShop ? esc(activeShop.description) : 'Discover certified natural gemstones, 18K gold, platinum, and hallmarked Silver 925 pieces from verified ateliers.'}
                        </p>
                    </div>
                    <div style="display:flex; gap:10px; flex-wrap:wrap;">
                        ${activeShop ? `<button type="button" class="icon-pill-btn" onclick="applyCatalogFilter({ selectedShopSlug: '' })">All Shops</button>` : ''}
                        <button type="button" class="icon-pill-btn" onclick="AppRouter.go('showcase', { slide: 0 })">&larr; 3D Stage</button>
                    </div>
                </div>

                <!-- Dynamic Category Cards from MongoDB -->
                <div class="category-cards-grid">
                    ${cats
                .map((cat) => {
                    const isSel = AppState.selectedCategory === cat.slug;
                    return `
                                <button type="button" class="category-card ${isSel ? 'selected' : ''}" onclick="applyCatalogFilter({ selectedCategory: AppState.selectedCategory === '${esc(cat.slug)}' ? 'All' : '${esc(cat.slug)}' })">
                                    <img src="${esc(cat.image)}" onerror="this.src=JEWELRY_FALLBACK_SVG" alt="${esc(cat.label || cat.name)}">
                                    <div class="category-card-scrim"></div>
                                    <div class="category-card-body">
                                        <span class="category-card-count">${cat.itemCount || 0} Piece${cat.itemCount === 1 ? '' : 's'}</span>
                                        <div class="category-card-name">${esc(cat.label || cat.name)}</div>
                                    </div>
                                </button>
                            `;
                })
                .join('')}
                </div>

                <!-- Filter Bar -->
                <div class="filter-toolbar">
                    <div class="pill-group">
                        <button type="button" class="filter-pill ${AppState.selectedCategory === 'All' ? 'active' : ''}" onclick="applyCatalogFilter({ selectedCategory: 'All' })">All</button>
                        ${cats
                .map(
                    (cat) => `
                                <button type="button" class="filter-pill ${AppState.selectedCategory === cat.slug ? 'active' : ''}" onclick="applyCatalogFilter({ selectedCategory: '${esc(cat.slug)}' })">${esc(cat.name)}</button>
                            `
                )
                .join('')}
                    </div>
                    <div class="filter-inputs">
                        <input id="catalog-search-input" type="text" class="luxury-input" placeholder="Search jewelry..." value="${esc(AppState.searchQuery)}" oninput="handleCatalogSearch(this.value)">
                        <select class="luxury-select" onchange="applyCatalogFilter({ selectedShopSlug: this.value })">
                            <option value="">All Shops</option>
                            ${shops
                .map(
                    (s) =>
                        `<option value="${esc(s.slug)}" ${AppState.selectedShopSlug === s.slug ? 'selected' : ''}>${esc(s.name)}</option>`
                )
                .join('')}
                        </select>
                        <select class="luxury-select" onchange="applyCatalogFilter({ selectedMetal: this.value })">
                            ${metals
                .map(
                    (m) =>
                        `<option value="${esc(m)}" ${AppState.selectedMetal === m ? 'selected' : ''}>${esc(m)}</option>`
                )
                .join('')}
                        </select>
                        <select class="luxury-select" onchange="applyCatalogFilter({ sortBy: this.value })">
                            <option value="default" ${AppState.sortBy === 'default' ? 'selected' : ''}>Featured Order</option>
                            <option value="price-asc" ${AppState.sortBy === 'price-asc' ? 'selected' : ''}>Price: Low to High</option>
                            <option value="price-desc" ${AppState.sortBy === 'price-desc' ? 'selected' : ''}>Price: High to Low</option>
                            <option value="newest" ${AppState.sortBy === 'newest' ? 'selected' : ''}>Newest Arrivals</option>
                        </select>
                        <button type="button" class="filter-pill" onclick="applyCatalogFilter({ selectedCategory: 'All', selectedMetal: 'All Metals', selectedShopSlug: '', searchQuery: '', sortBy: 'default' })">Reset</button>
                    </div>
                </div>

                ${products.length === 0
                ? `
                    <div class="panel-card" style="text-align:center; padding:56px 24px;">
                        <p style="color:var(--ink-muted); margin-bottom:16px;">No jewelry pieces match your current filters.</p>
                        <button type="button" class="btn-gold" onclick="applyCatalogFilter({ selectedCategory: 'All', selectedMetal: 'All Metals', selectedShopSlug: '', searchQuery: '', sortBy: 'default' })">Show All Pieces</button>
                    </div>
                `
                : `
                    <div class="products-grid">
                        ${products
                    .map(
                        (p) => `
                            <article class="product-card">
                                <div>
                                    <div class="product-media" style="cursor:pointer;" onclick="viewProduct('${esc(p.id)}')">
                                        <img src="${esc(p.image)}" onerror="this.src=JEWELRY_FALLBACK_SVG" alt="${esc(p.title)}">
                                        <span class="product-badge-left">${esc(p.metal)}</span>
                                        <span class="product-badge-right">${esc(p.carat)}</span>
                                    </div>
                                    <div class="product-body">
                                        <button type="button" class="product-shop-link" onclick="applyCatalogFilter({ selectedShopSlug: '${esc(p.shopSlug)}' })">${esc(p.shopName)}</button>
                                        <h3 class="product-title" style="cursor:pointer;" onclick="viewProduct('${esc(p.id)}')">${esc(p.title)}</h3>
                                        <div class="product-meta">
                                            <span class="product-price">${formatMoney(p.price)}</span>
                                            <span class="product-cert">${esc(p.hallmark)} &bull; ${p.stock > 0 ? `${p.stock} in stock` : 'Sold Out'}</span>
                                        </div>
                                    </div>
                                </div>
                                <div class="product-actions">
                                    <button type="button" class="btn-outline" onclick="viewProduct('${esc(p.id)}')">View Product</button>
                                    ${canBuy
                                ? `<button type="button" class="btn-gold" ${p.stock <= 0 ? 'disabled' : ''} onclick="addToBag('${esc(p.id)}', 1, 'cart')">${p.stock > 0 ? 'Add to Cart' : 'Sold Out'}</button>`
                                : `<button type="button" class="btn-outline" onclick="AppRouter.go('dashboard')">Seller Studio</button>`
                            }
                                </div>
                            </article>
                        `
                    )
                    .join('')}
                    </div>
                `
            }
            </div>
        `;
    }

    function renderCheckoutStepper(activeStep) {
        const steps = [
            { num: 1, label: 'Browse Products', action: "AppRouter.go('categories')" },
            { num: 2, label: 'View Product', action: AppState.activeProductId ? `viewProduct('${esc(AppState.activeProductId)}')` : "AppRouter.go('categories')" },
            { num: 3, label: 'Shopping Cart', action: "AppRouter.go('cart')" },
            { num: 4, label: 'Delivery Details', action: AppState.cart.items.length ? "AppRouter.go('checkout')" : "AppRouter.go('cart')" }
        ];
        return `
            <div class="ecom-stepper">
                ${steps
                .map((st, idx) => {
                    const isDone = st.num < activeStep;
                    const isCurrent = st.num === activeStep;
                    return `
                            <button type="button" class="ecom-step ${isCurrent ? 'active' : ''} ${isDone ? 'done' : ''}" onclick="${st.action}">
                                <span class="ecom-step-num">${isDone ? '✓' : st.num}</span>
                                <span class="ecom-step-label">${st.label}</span>
                            </button>
                            ${idx < steps.length - 1 ? '<span class="ecom-step-line"></span>' : ''}
                        `;
                })
                .join('')}
            </div>
        `;
    }

    function renderProductDetailView() {
        const p = AppState.activeProduct;
        if (!p) {
            return `
                <div class="mp-container">
                    <div class="panel-card" style="text-align:center; padding:64px 24px;">
                        <p style="color:var(--ink-muted); margin-bottom:16px;">Product not found.</p>
                        <button type="button" class="btn-gold" onclick="AppRouter.go('categories')">Back to Catalog</button>
                    </div>
                </div>
            `;
        }

        const canBuy = !AppState.user || AppState.user.role === 'BUYER';
        const qty = Math.max(1, Math.min(Math.max(1, p.stock), AppState.productDetailQty || 1));
        const related = (AppState.products || [])
            .filter((item) => item.id !== p.id && (item.shopSlug === p.shopSlug || item.categoryId === p.categoryId))
            .slice(0, 3);

        return `
            <div class="mp-container">
                ${renderCheckoutStepper(2)}

                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:24px;">
                    <div style="font-size:12px; color:var(--ink-muted);">
                        <button type="button" class="crumb-link" onclick="AppRouter.go('showcase', { slide: 0 })">Home</button> /
                        <button type="button" class="crumb-link" onclick="AppRouter.go('categories', { category: 'All', shopSlug: '' })">Catalog</button> /
                        <button type="button" class="crumb-link" onclick="AppRouter.go('categories', { category: '${esc(p.categorySlug || 'All')}', shopSlug: '' })">${esc(p.categoryName)}</button> /
                        <span style="color:var(--gold-deep);">${esc(p.title)}</span>
                    </div>
                    <button type="button" class="icon-pill-btn" onclick="AppRouter.go('categories')">&larr; Back to Products</button>
                </div>

                <div class="product-detail-shell">
                    <div class="product-detail-media">
                        <img src="${esc(p.image)}" onerror="this.src=JEWELRY_FALLBACK_SVG" alt="${esc(p.title)}">
                        <span class="product-badge-left">${esc(p.metal)}</span>
                        <span class="product-badge-right">${esc(p.carat)}</span>
                    </div>

                    <div class="product-detail-info">
                        <button type="button" class="product-shop-link" style="font-size:11px;" onclick="AppRouter.go('categories', { category: 'All', shopSlug: '${esc(p.shopSlug)}' })">
                            Sold by ${esc(p.shopName)} ${p.shopOrigin ? `&bull; ${esc(p.shopOrigin)}` : ''} &rarr;
                        </button>
                        <h1 class="mp-title" style="font-size:clamp(32px, 3.8vw, 52px); margin-top:4px; margin-bottom:14px;">${esc(p.title)}</h1>

                        <div style="display:flex; align-items:center; gap:16px; flex-wrap:wrap; margin-bottom:20px;">
                            <div style="font-size:30px; font-weight:600; color:var(--gold-deep);">${formatMoney(p.price)}</div>
                            <span class="status-badge ${p.stock > 0 ? 'sent' : 'failed'}">
                                ${p.stock > 0 ? `In Stock (${p.stock} Available)` : 'Out of Stock'}
                            </span>
                        </div>

                        <p style="font-size:14px; color:var(--ink-soft); line-height:1.8; margin-bottom:24px;">${esc(p.description)}</p>

                        <div class="spec-grid">
                            <div class="spec-box"><span>Category</span><strong>${esc(p.categoryName)}</strong></div>
                            <div class="spec-box"><span>Precious Metal</span><strong>${esc(p.metal)}</strong></div>
                            <div class="spec-box"><span>Carat / Weight</span><strong>${esc(p.carat)}</strong></div>
                            <div class="spec-box"><span>Certificate / Hallmark</span><strong style="color:var(--gold-deep);">${esc(p.hallmark)}</strong></div>
                        </div>

                        ${canBuy
                ? `
                            <div style="margin-top:24px; padding-top:20px; border-top:1px solid var(--border-hairline);">
                                <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:14px; margin-bottom:18px;">
                                    <div>
                                        <span class="field-label" style="margin-bottom:4px;">Select Quantity</span>
                                        <div style="display:inline-flex; align-items:center; gap:10px; background:var(--bg-subtle); border:1px solid var(--border-hairline); border-radius:12px; padding:4px 8px;">
                                            <button type="button" class="filter-pill" style="padding:4px 12px;" onclick="adjustDetailQty(-1)">&minus;</button>
                                            <strong style="min-width:24px; text-align:center; color:var(--ink);">${qty}</strong>
                                            <button type="button" class="filter-pill" style="padding:4px 12px;" onclick="adjustDetailQty(1)">+</button>
                                        </div>
                                    </div>
                                    <div style="text-align:right;">
                                        <span class="field-label" style="margin-bottom:4px;">Line Subtotal</span>
                                        <strong style="font-size:22px; color:var(--gold-deep);">${formatMoney(p.price * qty)}</strong>
                                    </div>
                                </div>

                                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px;">
                                    <button type="button" class="btn-gold" style="padding:15px 18px;" ${p.stock <= 0 ? 'disabled' : ''} onclick="addToBag('${esc(p.id)}', ${qty}, 'cart')">
                                        Add to Cart &rarr;
                                    </button>
                                    <button type="button" class="btn-outline" style="padding:15px 18px; border-color:var(--border-gold); color:var(--gold-bright);" ${p.stock <= 0 ? 'disabled' : ''} onclick="addToBag('${esc(p.id)}', ${qty}, 'checkout')">
                                        Order Now &rarr;
                                    </button>
                                </div>
                            </div>
                        `
                : `
                            <div class="panel-card" style="margin-top:20px; margin-bottom:0; padding:16px;">
                                <div style="font-size:13px; color:var(--ink-soft);">
                                    Signed in as <strong>${esc(AppState.user.role)}</strong>. Only Buyer accounts can add to cart and place orders.
                                </div>
                            </div>
                        `
            }

                        <div style="display:flex; flex-wrap:wrap; gap:12px; margin-top:20px; font-size:11px; color:var(--ink-muted);">
                            <span>&#10003; Insured Armored Delivery</span>
                            <span>&#10003; Escrow Protected</span>
                            <span>&#10003; Instant Email Order Confirmations</span>
                        </div>
                    </div>
                </div>

                ${related.length
                ? `
                    <div style="margin-top:44px;">
                        <span class="mp-kicker">You May Also Admire</span>
                        <h2 style="font-family:'Italiana',serif; font-size:32px; color:var(--ink); margin-bottom:20px;">Related Creations</h2>
                        <div class="products-grid">
                            ${related
                    .map(
                        (r) => `
                                <article class="product-card">
                                    <div>
                                        <div class="product-media" style="cursor:pointer;" onclick="viewProduct('${esc(r.id)}')">
                                            <img src="${esc(r.image)}" onerror="this.src=JEWELRY_FALLBACK_SVG" alt="${esc(r.title)}">
                                            <span class="product-badge-left">${esc(r.metal)}</span>
                                        </div>
                                        <div class="product-body">
                                            <div style="font-size:10px; color:var(--gold); text-transform:uppercase; letter-spacing:1.5px; margin-bottom:4px;">${esc(r.shopName)}</div>
                                            <h3 class="product-title" style="cursor:pointer;" onclick="viewProduct('${esc(r.id)}')">${esc(r.title)}</h3>
                                            <div class="product-price">${formatMoney(r.price)}</div>
                                        </div>
                                    </div>
                                    <div class="product-actions">
                                        <button type="button" class="btn-outline" onclick="viewProduct('${esc(r.id)}')">View Product</button>
                                        ${canBuy
                                ? `<button type="button" class="btn-gold" ${r.stock <= 0 ? 'disabled' : ''} onclick="addToBag('${esc(r.id)}', 1, 'cart')">Add to Cart</button>`
                                : ''
                            }
                                    </div>
                                </article>
                            `
                    )
                    .join('')}
                        </div>
                    </div>
                `
                : ''
            }
            </div>
        `;
    }

    function renderShopsCategoriesView() {
        const shopCats = AppState.shopCategories;
        const shops = AppState.shops;

        return `
            <div class="mp-container">
                <div class="mp-header">
                    <div>
                        <span class="mp-kicker">Verified Multi-Vendor Maisons</span>
                        <h1 class="mp-title">Shops &amp; Ateliers</h1>
                        <p class="mp-subtitle">Explore independent ateliers and verified boutiques — register as a Seller to launch your own shop.</p>
                    </div>
                    <div style="display:flex; gap:10px; flex-wrap:wrap;">
                        ${!AppState.user
                ? `<button type="button" class="btn-gold" onclick="AppRouter.go('auth', { authTab: 'register', registerRole: 'SELLER' })">+ Open Your Shop</button>`
                : ''
            }
                        <button type="button" class="icon-pill-btn" onclick="AppRouter.go('showcase', { slide: 0 })">&larr; 3D Stage</button>
                    </div>
                </div>

                <div class="filter-toolbar">
                    <div class="pill-group">
                        <button type="button" class="filter-pill ${AppState.selectedShopCategory === 'all' ? 'active' : ''}" onclick="applyShopCategoryFilter('all')">All Ateliers</button>
                        ${shopCats
                .map(
                    (cat) => `
                            <button type="button" class="filter-pill ${AppState.selectedShopCategory === cat.slug ? 'active' : ''}" onclick="applyShopCategoryFilter('${esc(cat.slug)}')">${esc(cat.name)}</button>
                        `
                )
                .join('')}
                    </div>
                    <span style="font-size:12px; color:var(--ink-muted);">Showing ${shops.length} Shop${shops.length === 1 ? '' : 's'}</span>
                </div>

                ${shops.length === 0
                ? `
                    <div class="panel-card" style="text-align:center; padding:56px 24px;">
                        <p style="color:var(--ink-muted); margin-bottom:16px;">No shops listed in this category yet.</p>
                        <button type="button" class="btn-gold" onclick="applyShopCategoryFilter('all')">Show All Shops</button>
                    </div>
                `
                : `
                    <div class="shops-grid">
                        ${shops
                    .map(
                        (s) => `
                            <article class="shop-card">
                                <div>
                                    <div class="shop-banner">
                                        <img src="${esc(s.banner)}" onerror="this.src=JEWELRY_FALLBACK_SVG" alt="${esc(s.name)}">
                                        <div class="shop-banner-scrim"></div>
                                        <span class="shop-category-tag">${esc(s.categoryName || 'Atelier')}</span>
                                        <span class="shop-rating-tag">${Number(s.rating || 5).toFixed(1)} &#9733; &bull; ${esc(s.origin)}</span>
                                    </div>
                                    <div class="shop-body">
                                        <h2 class="shop-name">${esc(s.name)}</h2>
                                        <p class="shop-desc">${esc(s.description)}</p>
                                        <div class="shop-tags">
                                            ${(s.specialties || []).map((tag) => `<span class="shop-tag">${esc(tag)}</span>`).join('')}
                                            <span class="shop-tag" style="color:var(--gold-deep); border-color:rgba(197,159,93,0.4);">${esc(s.status)} &bull; ${s.productCount || 0} Piece${s.productCount === 1 ? '' : 's'}</span>
                                        </div>
                                        <button type="button" class="btn-gold" style="width:100%;" onclick="AppRouter.go('categories', { category: 'All', shopSlug: '${esc(s.slug)}' })">
                                            Explore ${esc(s.name)} Collection &rarr;
                                        </button>
                                    </div>
                                </div>
                            </article>
                        `
                    )
                    .join('')}
                    </div>
                `
            }
            </div>
        `;
    }

    function renderAuthView() {
        const isLogin = AppState.authTab === 'login';
        const isSeller = AppState.registerRole === 'SELLER';
        const pending = AppState.pendingVerification;

        return `
            <div class="mp-container">
                <div class="auth-shell">
                    <div class="auth-visual">
                        <img src="https://images.unsplash.com/photo-1603561591411-07134e71a2a9?auto=format&fit=crop&w=900&q=85" onerror="this.src=JEWELRY_FALLBACK_SVG" alt="Diamond Solitaire Jewelry">
                        <div class="auth-visual-scrim"></div>
                        <div class="auth-visual-content">
                            <span class="mp-kicker">Private Member Access</span>
                            <h2 class="mp-title" style="font-size:44px; margin-bottom:12px; color:#faf7f2;">The Collector Vault</h2>
                            <p style="font-size:13px; color:#e6ddd1; line-height:1.7;">
                                Manage your private jewelry acquisitions, track insured deliveries, or run your independent boutique with verified email security and instant order confirmations.
                            </p>
                        </div>
                        <div class="auth-visual-content" style="display:flex; flex-direction:column; gap:10px;">
                            <div class="auth-feature-pill">
                                <strong>Buyer Account</strong>
                                <span>Shop from all verified boutiques with personal email order confirmations &amp; delivery tracking.</span>
                            </div>
                            <div class="auth-feature-pill">
                                <strong>Seller Account + Order Emails</strong>
                                <span>Create your own shop, manage inventory, and receive detailed email alerts for every order.</span>
                            </div>
                        </div>
                    </div>

                    <div class="auth-form-pane">
                        <div class="auth-tabs">
                            <button type="button" class="auth-tab ${isLogin ? 'active' : ''}" onclick="AppState.authTab='login'; renderMarketplaceView();">Sign In</button>
                            <button type="button" class="auth-tab ${!isLogin ? 'active' : ''}" onclick="AppState.authTab='register'; renderMarketplaceView();">Create Account</button>
                        </div>

                        ${isLogin
                ? `
                            ${AppState.verifiedBannerMessage
                    ? `<div style="padding:12px 14px; border-radius:12px; background:rgba(22,163,74,0.10); border:1px solid rgba(22,163,74,0.35); color:#15803d; font-size:12px; line-height:1.5; margin-bottom:16px;">
                                        <strong>✓ Account Created!</strong> ${esc(AppState.verifiedBannerMessage)}
                                       </div>`
                    : ''
                }
                            <form onsubmit="event.preventDefault(); submitLogin(this);">
                                <div class="field-group">
                                    <label class="field-label">Email Address</label>
                                    <input type="email" name="email" required autocomplete="email" value="${esc(AppState.verifiedLoginEmail || '')}" placeholder="you@example.com" class="luxury-input" style="width:100%;">
                                </div>
                                <div class="field-group">
                                    <label class="field-label">Password</label>
                                    <div class="input-with-btn">
                                        <input id="login-password" type="password" name="password" required autocomplete="current-password" placeholder="Enter your password" class="luxury-input" style="width:100%;">
                                        <button type="button" class="input-toggle-btn" onclick="togglePasswordVisibility('login-password', this)">Show</button>
                                    </div>
                                </div>
                                <button type="submit" class="btn-gold" style="width:100%; padding:14px 18px; margin-top:8px;">
                                    Sign In Securely &rarr;
                                </button>
                                <p style="font-size:12px; color:var(--ink-muted); text-align:center; margin-top:16px;">
                                    New to Éternelle Gems?
                                    <button type="button" style="background:none; border:none; color:var(--gold-deep); text-decoration:underline;" onclick="AppState.authTab='register'; renderMarketplaceView();">Register as Buyer or Seller</button>
                                </p>
                            </form>
                        `
                : pending
                    ? `
                            <form onsubmit="event.preventDefault(); submitVerifyEmail(this);">
                                <div class="email-highlight-box" style="margin-bottom:18px;">
                                    <span class="mp-kicker" style="margin-bottom:4px;">Step 2 of 2 &bull; Email Verification</span>
                                    <h3 style="font-family:'Italiana',serif; font-size:28px; color:var(--ink); margin-bottom:6px;">Verify Your Email</h3>
                                    <p style="font-size:13px; color:var(--ink-soft); line-height:1.6;">
                                        We sent a 6-digit verification code to <strong style="color:var(--gold-deep);">${esc(pending.email)}</strong> for your
                                        <strong>${pending.role === 'SELLER' ? 'Seller' : 'Buyer'}</strong> account.
                                        Your account will be created once verified, then you can sign in.
                                    </p>
                                    ${pending.previewUrl
                        ? `<div style="margin-top:10px;">
                                                <a href="${esc(pending.previewUrl)}" target="_blank" rel="noopener noreferrer" class="btn-email" style="text-decoration:none; padding:7px 14px; font-size:11px;">
                                                    Open Verification Email Preview &rarr;
                                                </a>
                                               </div>`
                        : ''
                    }
                                </div>

                                <div class="field-group">
                                    <label class="field-label">Enter 6-Digit Verification Code *</label>
                                    <input type="text" name="code" required maxlength="6" inputmode="numeric" pattern="[0-9]{6}" autocomplete="one-time-code" placeholder="000000" class="otp-code-input">
                                    <div style="font-size:11px; color:var(--ink-muted); margin-top:6px;">
                                        Check your inbox (and spam folder). Code expires in ${pending.expiresInMinutes || 10} minutes.
                                    </div>
                                </div>

                                <button type="submit" class="btn-gold" style="width:100%; padding:14px 18px; margin-top:8px;">
                                    Verify Code &amp; Create Account &rarr;
                                </button>

                                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-top:16px;">
                                    <button type="button" class="filter-pill" onclick="resendVerificationCode(this)">Resend Verification Code</button>
                                    <button type="button" style="background:none; border:none; color:var(--ink-muted); font-size:12px; text-decoration:underline;" onclick="cancelPendingVerification()">&larr; Edit Registration Details</button>
                                </div>
                            </form>
                        `
                    : `
                            <form onsubmit="event.preventDefault(); submitRegister(this);">
                                <div class="field-group">
                                    <label class="field-label">Choose Your Account Type *</label>
                                    <div class="role-selector-grid">
                                        <button type="button" class="role-choice-card ${!isSeller ? 'selected' : ''}" onclick="selectRegisterRole('BUYER')">
                                            <strong>Buyer / Shopper</strong>
                                            <span>Browse &amp; shop from all ateliers</span>
                                        </button>
                                        <button type="button" class="role-choice-card ${isSeller ? 'selected' : ''}" onclick="selectRegisterRole('SELLER')">
                                            <strong>Seller / Shop Owner</strong>
                                            <span>Create shop + email order alerts</span>
                                        </button>
                                    </div>
                                </div>

                                <div class="grid-2">
                                    <div class="field-group">
                                        <label class="field-label">Full Name *</label>
                                        <input type="text" name="name" required minlength="2" autocomplete="name" placeholder="Full Name" class="luxury-input" style="width:100%;">
                                    </div>
                                    <div class="field-group">
                                        <label class="field-label">Email Address *</label>
                                        <input type="email" name="email" required autocomplete="email" placeholder="you@domain.com" class="luxury-input" style="width:100%;">
                                    </div>
                                </div>

                                ${isSeller
                        ? `
                                    <div class="field-group">
                                        <label class="field-label">Contact Phone (Optional)</label>
                                        <input type="tel" name="phone" placeholder="+923001234567" class="luxury-input" style="width:100%;">
                                    </div>
                                `
                        : `
                                    <div class="grid-2">
                                        <div class="field-group">
                                            <label class="field-label">Phone Number (Optional)</label>
                                            <input type="tel" name="phone" placeholder="+923001234567" class="luxury-input" style="width:100%;">
                                        </div>
                                        <div class="field-group">
                                            <label class="field-label">Delivery Address (Optional)</label>
                                            <input type="text" name="shippingAddress" placeholder="City, Street / Suite" class="luxury-input" style="width:100%;">
                                        </div>
                                    </div>
                                `
                    }

                                <div class="grid-2">
                                    <div class="field-group">
                                        <label class="field-label">Password *</label>
                                        <div class="input-with-btn">
                                            <input id="reg-password" type="password" name="password" required minlength="8" autocomplete="new-password" placeholder="Min 8 chars" class="luxury-input" style="width:100%;" oninput="updatePasswordStrengthUI(this.value)">
                                            <button type="button" class="input-toggle-btn" onclick="togglePasswordVisibility('reg-password', this)">Show</button>
                                        </div>
                                    </div>
                                    <div class="field-group">
                                        <label class="field-label">Confirm Password *</label>
                                        <input type="password" name="confirmPassword" required minlength="8" autocomplete="new-password" placeholder="Re-enter password" class="luxury-input" style="width:100%;">
                                    </div>
                                </div>

                                <div class="pw-meter-wrap">
                                    <div class="pw-meter-track"><div id="pw-strength-bar" class="pw-meter-fill"></div></div>
                                    <div style="display:flex; justify-content:space-between; align-items:center; margin-top:6px; flex-wrap:wrap; gap:6px;">
                                        <span id="pw-strength-label" style="font-size:11px; color:var(--ink-muted);">Enter a strong password</span>
                                        <div class="pw-rules">
                                            <span id="pw-rule-len">8+ chars</span>
                                            <span id="pw-rule-upper">A-Z</span>
                                            <span id="pw-rule-lower">a-z</span>
                                            <span id="pw-rule-num">0-9</span>
                                            <span id="pw-rule-sym">!@#$</span>
                                        </div>
                                    </div>
                                </div>

                                <div class="email-highlight-box" style="margin-top:12px; font-size:12px; color:var(--ink-soft);">
                                    <strong style="color:var(--gold-deep);">Email Verification Required:</strong>
                                    We will email a 6-digit code to verify your address before creating your ${isSeller ? 'Seller' : 'Buyer'} account.
                                </div>

                                <button type="submit" class="btn-gold" style="width:100%; padding:14px 18px; margin-top:14px;">
                                    Send Verification Code &rarr;
                                </button>
                            </form>
                        `
            }
                    </div>
                </div>
            </div>
        `;
    }

    function renderCartView() {
        const user = AppState.user;
        if (!user) {
            return `
                <div class="mp-container">
                    ${renderCheckoutStepper(3)}
                    <div class="panel-card" style="text-align:center; padding:64px 24px;">
                        <span class="mp-kicker">Buyer Shopping Cart</span>
                        <h2 class="mp-title" style="font-size:40px; margin-bottom:12px;">Sign In as a Buyer</h2>
                        <p style="color:var(--ink-muted); max-width:480px; margin:0 auto 24px;">Create a Buyer account or sign in to save your shopping cart and place insured orders across all boutiques.</p>
                        <div style="display:flex; justify-content:center; gap:12px; flex-wrap:wrap;">
                            <button type="button" class="btn-gold" onclick="AppRouter.go('auth', { authTab: 'register', registerRole: 'BUYER' })">Create Buyer Account</button>
                            <button type="button" class="btn-outline" style="flex:0 0 auto;" onclick="AppRouter.go('auth', { authTab: 'login' })">Sign In</button>
                        </div>
                    </div>
                </div>
            `;
        }

        const cart = AppState.cart;
        const uniqueShops = [...new Set(cart.items.map((i) => i.shopName))];

        return `
            <div class="mp-container">
                ${renderCheckoutStepper(3)}

                <div class="mp-header">
                    <div>
                        <span class="mp-kicker">Step 3 &bull; Armored Escrow Cart</span>
                        <h1 class="mp-title">Shopping Cart</h1>
                        <p class="mp-subtitle">Review your selected pieces and quantities before proceeding to delivery details.</p>
                    </div>
                    <button type="button" class="icon-pill-btn" onclick="AppRouter.go('categories')">&larr; Continue Shopping</button>
                </div>

                ${cart.items.length === 0
                ? `
                    <div class="panel-card" style="text-align:center; padding:64px 24px;">
                        <p style="color:var(--ink-muted); margin-bottom:18px;">Your shopping cart is currently empty.</p>
                        <button type="button" class="btn-gold" onclick="AppRouter.go('categories')">Browse Products</button>
                    </div>
                `
                : `
                    <div class="cart-checkout-grid">
                        <div style="display:flex; flex-direction:column; gap:14px;">
                            ${cart.items
                    .map(
                        (item) => `
                                <div class="panel-card cart-item-row" style="margin-bottom:0;">
                                    <img src="${esc(item.image)}" onerror="this.src=JEWELRY_FALLBACK_SVG" alt="${esc(item.title)}" style="width:92px; height:92px; border-radius:14px; object-fit:cover; cursor:pointer;" onclick="viewProduct('${esc(item.productId)}')">
                                    <div style="flex:1; min-width:180px;">
                                        <div style="font-size:10px; color:var(--gold); text-transform:uppercase; letter-spacing:1.5px;">${esc(item.shopName)}</div>
                                        <div style="font-family:'Italiana',serif; font-size:22px; color:var(--ink); cursor:pointer;" onclick="viewProduct('${esc(item.productId)}')">${esc(item.title)}</div>
                                        <div style="font-size:12px; color:var(--ink-muted); margin-top:2px;">${esc(item.metal)} &bull; ${esc(item.carat)}</div>
                                        <div style="font-size:14px; color:var(--gold-deep); font-weight:600; margin-top:6px;">${formatMoney(item.price)} &times; ${item.qty} = ${formatMoney(item.lineTotal)}</div>
                                    </div>
                                    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                                        <button type="button" class="filter-pill" onclick="updateBagQty('${esc(item.productId)}', ${item.qty - 1})">&minus;</button>
                                        <span style="min-width:22px; text-align:center; font-weight:600;">${item.qty}</span>
                                        <button type="button" class="filter-pill" onclick="updateBagQty('${esc(item.productId)}', ${item.qty + 1})">+</button>
                                        <button type="button" class="filter-pill" style="color:#b91c1c; border-color:rgba(239,68,68,0.35);" title="Remove item" onclick="updateBagQty('${esc(item.productId)}', 0)">Remove</button>
                                    </div>
                                </div>
                            `
                    )
                    .join('')}
                        </div>

                        <aside class="panel-card" style="position:sticky; top:20px; border-color:var(--border-gold);">
                            <span class="mp-kicker">Cart Summary</span>
                            <h3 style="font-family:'Italiana',serif; font-size:30px; color:var(--ink); margin-bottom:18px;">Order Summary</h3>

                            <div class="summary-row">
                                <span>Items (${cart.itemCount})</span>
                                <strong>${formatMoney(cart.subtotal)}</strong>
                            </div>
                            <div class="summary-row">
                                <span>Insured Armored Shipping</span>
                                <strong style="color:#15803d;">Complimentary</strong>
                            </div>
                            <div class="summary-row">
                                <span>Escrow Protection</span>
                                <strong style="color:var(--gold-deep);">Included</strong>
                            </div>
                            <div class="summary-row summary-total">
                                <span>Total</span>
                                <strong style="color:var(--gold-deep); font-size:22px;">${formatMoney(cart.subtotal)}</strong>
                            </div>

                            <div style="padding:12px; border-radius:12px; background:rgba(166,123,72,0.08); border:1px solid rgba(166,123,72,0.3); font-size:12px; color:var(--ink-soft); margin:16px 0 20px;">
                                <strong style="color:var(--gold-deep);">Email Order Confirmations:</strong>
                                Confirmation emails will be sent to you and ${uniqueShops.length} shop${uniqueShops.length === 1 ? '' : 's'} (${uniqueShops.map(esc).join(', ')}) as soon as you complete delivery details.
                            </div>

                            <button type="button" class="btn-gold" style="width:100%; padding:15px; font-size:12px;" onclick="AppRouter.go('checkout')">
                                Order Now &rarr;
                            </button>
                            <button type="button" class="btn-outline" style="width:100%; margin-top:10px; padding:12px;" onclick="AppRouter.go('categories')">
                                Continue Browsing
                            </button>
                        </aside>
                    </div>
                `
            }
            </div>
        `;
    }

    function renderCheckoutView() {
        const user = AppState.user;
        const cart = AppState.cart;
        if (!user || !cart.items.length) return renderCartView();

        const uniqueShops = [...new Set(cart.items.map((i) => i.shopName))];
        const pay = AppState.selectedPaymentMethod || 'ESCROW_CARD';

        return `
            <div class="mp-container">
                ${renderCheckoutStepper(4)}

                <div class="mp-header">
                    <div>
                        <span class="mp-kicker">Step 4 &bull; Delivery Details &amp; Confirmation</span>
                        <h1 class="mp-title">Delivery Details</h1>
                        <p class="mp-subtitle">Enter your delivery details below to complete your order. Upon confirmation you will be redirected to the Home page.</p>
                    </div>
                    <button type="button" class="icon-pill-btn" onclick="AppRouter.go('cart')">&larr; Back to Cart</button>
                </div>

                <div class="cart-checkout-grid">
                    <form class="panel-card" style="margin-bottom:0;" onsubmit="event.preventDefault(); placeEscrowOrder(this);">
                        <h3 style="font-family:'Italiana',serif; font-size:28px; color:var(--ink); margin-bottom:18px;">Recipient &amp; Shipping Address</h3>

                        <div class="grid-2">
                            <div class="field-group">
                                <label class="field-label">Recipient Full Name *</label>
                                <input type="text" name="buyerName" required value="${esc(user.name)}" placeholder="Full Name" class="luxury-input" style="width:100%;">
                            </div>
                            <div class="field-group">
                                <label class="field-label">Phone Number *</label>
                                <input type="tel" name="buyerPhone" required value="${esc(user.phone || '')}" placeholder="+923001234567" class="luxury-input" style="width:100%;">
                                <div style="font-size:11px; color:var(--ink-muted); margin-top:4px;">Used by our insured courier for delivery updates.</div>
                            </div>
                        </div>

                        <div class="field-group">
                            <label class="field-label" style="color:var(--gold-deep);">Email Address (For Order Confirmation) *</label>
                            <input type="email" name="buyerEmail" required value="${esc(user.email)}" placeholder="buyer@example.com" class="luxury-input" style="width:100%; border-color:rgba(166,123,72,0.45);">
                            <div style="font-size:11px; color:var(--ink-muted); margin-top:4px;">Your order confirmation receipt will be emailed to this address.</div>
                        </div>

                        <div class="field-group">
                            <label class="field-label">Street Address / House / Suite *</label>
                            <input type="text" name="streetAddress" required value="${esc(user.shippingAddress || '')}" placeholder="House 14-B, Street 5, Clifton Block 4" class="luxury-input" style="width:100%;">
                        </div>

                        <div class="grid-3">
                            <div class="field-group">
                                <label class="field-label">City *</label>
                                <input type="text" name="city" required placeholder="Karachi" class="luxury-input" style="width:100%;">
                            </div>
                            <div class="field-group">
                                <label class="field-label">Postal / ZIP Code *</label>
                                <input type="text" name="postalCode" required placeholder="75600" class="luxury-input" style="width:100%;">
                            </div>
                            <div class="field-group">
                                <label class="field-label">Country *</label>
                                <input type="text" name="country" required value="Pakistan" placeholder="Pakistan" class="luxury-input" style="width:100%;">
                            </div>
                        </div>

                        <div class="field-group">
                            <label class="field-label">Delivery Instructions / Ring Size / Gift Note (Optional)</label>
                            <textarea name="notes" rows="2" placeholder="Ring size, preferred delivery time, or special note for the jeweler..." class="luxury-input" style="width:100%;"></textarea>
                        </div>

                        <div class="field-group" style="margin-top:20px;">
                            <label class="field-label">Payment Method *</label>
                            <input type="hidden" id="checkout-payment-method" name="paymentMethod" value="${esc(pay)}">
                            <div class="payment-grid">
                                <button type="button" class="payment-choice-card ${pay === 'ESCROW_CARD' ? 'selected' : ''}" data-method="ESCROW_CARD" onclick="selectPaymentMethod('ESCROW_CARD')">
                                    <strong>Insured Escrow Card</strong>
                                    <span>Funds protected until delivery</span>
                                </button>
                                <button type="button" class="payment-choice-card ${pay === 'CASH_ON_DELIVERY' ? 'selected' : ''}" data-method="CASH_ON_DELIVERY" onclick="selectPaymentMethod('CASH_ON_DELIVERY')">
                                    <strong>Cash on Delivery</strong>
                                    <span>Pay armored courier on arrival</span>
                                </button>
                                <button type="button" class="payment-choice-card ${pay === 'BANK_WIRE' ? 'selected' : ''}" data-method="BANK_WIRE" onclick="selectPaymentMethod('BANK_WIRE')">
                                    <strong>Bank Wire</strong>
                                    <span>Direct verified escrow transfer</span>
                                </button>
                            </div>
                        </div>

                        <button type="submit" class="btn-gold" style="width:100%; padding:16px; font-size:12px; margin-top:12px;">
                            Complete Order (${formatMoney(cart.subtotal)}) &rarr;
                        </button>
                    </form>

                    <aside class="panel-card" style="position:sticky; top:20px; border-color:var(--border-gold);">
                        <span class="mp-kicker">Order Review</span>
                        <h3 style="font-family:'Italiana',serif; font-size:28px; color:var(--ink); margin-bottom:16px;">Your Pieces (${cart.itemCount})</h3>

                        <div style="display:flex; flex-direction:column; gap:12px; margin-bottom:18px;">
                            ${cart.items
                .map(
                    (item) => `
                                <div style="display:flex; gap:12px; align-items:center; padding-bottom:12px; border-bottom:1px solid var(--border-hairline);">
                                    <img src="${esc(item.image)}" onerror="this.src=JEWELRY_FALLBACK_SVG" alt="${esc(item.title)}" style="width:56px; height:56px; border-radius:10px; object-fit:cover;">
                                    <div style="flex:1;">
                                        <div style="font-size:10px; color:var(--gold); text-transform:uppercase; letter-spacing:1px;">${esc(item.shopName)}</div>
                                        <div style="font-size:13px; color:var(--ink); font-weight:500;">${esc(item.title)}</div>
                                        <div style="font-size:12px; color:var(--ink-muted);">Qty ${item.qty} &times; ${formatMoney(item.price)}</div>
                                    </div>
                                    <strong style="color:var(--gold-deep); font-size:14px;">${formatMoney(item.lineTotal)}</strong>
                                </div>
                            `
                )
                .join('')}
                        </div>

                        <div class="summary-row">
                            <span>Subtotal</span>
                            <strong>${formatMoney(cart.subtotal)}</strong>
                        </div>
                        <div class="summary-row">
                            <span>Insured Delivery</span>
                            <strong style="color:#15803d;">Free</strong>
                        </div>
                        <div class="summary-row summary-total">
                            <span>Grand Total</span>
                            <strong style="color:var(--gold-deep); font-size:22px;">${formatMoney(cart.subtotal)}</strong>
                        </div>

                        <div style="padding:12px; border-radius:12px; background:rgba(166,123,72,0.08); border:1px solid rgba(166,123,72,0.3); font-size:12px; color:var(--ink-soft); margin-top:16px;">
                            <strong style="color:var(--gold-deep);">Dual Email Confirmations:</strong>
                            You will receive a personal order confirmation email, and ${uniqueShops.map(esc).join(', ')} will immediately receive your order details by email.
                        </div>
                    </aside>
                </div>
            </div>
        `;
    }

    function renderDashboardView() {
        const user = AppState.user;
        if (!user) return renderAuthView();

        let body = '';
        if (user.role === 'SELLER') body = renderSellerPortal();
        else if (user.role === 'ADMIN') body = renderAdminPortal();
        else body = renderBuyerPortal();

        return `
            <div class="mp-container">
                <div class="mp-header">
                    <div>
                        <span class="mp-kicker">${esc(user.role)} Portal</span>
                        <h1 class="mp-title">${esc(user.name)}</h1>
                        <p class="mp-subtitle">
                            ${esc(user.email)}
                            ${user.phone ? ` &bull; <span style="color:var(--gold-deep);">Phone: ${esc(user.phone)}</span>` : ''}
                        </p>
                    </div>
                    <div style="display:flex; gap:10px; flex-wrap:wrap;">
                        <button type="button" class="icon-pill-btn" onclick="AppRouter.go('categories')">Catalog</button>
                        <button type="button" class="icon-pill-btn" onclick="AppRouter.go('shops')">All Shops</button>
                        <button type="button" class="icon-pill-btn" style="border-color:rgba(239,68,68,0.5); color:#b91c1c;" onclick="logoutUser(false)">Sign Out</button>
                    </div>
                </div>
                ${body}
            </div>
        `;
    }

    /* ================= BUYER PORTAL ================= */
    function renderBuyerPortal() {
        const user = AppState.user;
        const orders = AppState.buyerOrders;

        return `
            <div class="portal-tabs">
                <button type="button" class="filter-pill ${AppState.buyerTab === 'orders' ? 'active' : ''}" onclick="AppState.buyerTab='orders'; renderMarketplaceView();">My Orders (${orders.length})</button>
                <button type="button" class="filter-pill ${AppState.buyerTab === 'profile' ? 'active' : ''}" onclick="AppState.buyerTab='profile'; renderMarketplaceView();">Profile &amp; Security</button>
            </div>

            ${AppState.buyerTab === 'orders'
                ? `
                <div class="panel-card">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:18px;">
                        <h3 style="font-family:'Italiana',serif; font-size:28px; color:var(--ink);">Your Acquisitions</h3>
                        <button type="button" class="btn-gold" onclick="AppRouter.go('categories')">Shop All Boutiques</button>
                    </div>
                    ${orders.length === 0
                    ? `<p style="color:var(--ink-muted); padding:24px 0;">You have not placed any orders yet. Explore all verified shops to begin shopping.</p>`
                    : `
                        <div style="display:flex; flex-direction:column; gap:14px;">
                            ${orders
                        .map(
                            (o) => `
                                <div class="order-card">
                                    <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:10px; margin-bottom:10px;">
                                        <div>
                                            <strong style="color:var(--ink); font-size:16px;">${esc(o.orderNumber)}</strong>
                                            <div style="font-size:12px; color:var(--ink-muted);">${formatDate(o.createdAt)} &bull; Escrow: <span style="color:var(--gold-deep);">${esc(o.escrowStatus)}</span></div>
                                        </div>
                                        <div style="display:flex; align-items:center; gap:10px;">
                                            <strong style="color:var(--gold-deep); font-size:17px;">${formatMoney(o.total)}</strong>
                                            <span class="filter-pill active">${esc(o.status)}</span>
                                        </div>
                                    </div>
                                    <div style="font-size:12px; color:var(--ink-muted); margin-bottom:10px;">Delivery: ${esc(o.shippingAddress)}</div>
                                    ${(() => {
                                    const bem = o.buyerEmailNotification || {};
                                    if (!bem.status && !bem.recipientEmail) return '';
                                    const cls = bem.status === 'SENT' ? 'sent' : bem.status === 'FAILED' ? 'failed' : 'ready';
                                    return `
                                            <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin-bottom:10px;">
                                                <span class="status-badge ${cls}">Confirmation Email: ${esc(bem.status || 'LOGGED')}</span>
                                                ${bem.previewUrl ? `<a href="${esc(bem.previewUrl)}" target="_blank" rel="noopener noreferrer" class="btn-email" style="text-decoration:none; padding:5px 12px; font-size:10px;">View Email Preview</a>` : ''}
                                                <button type="button" class="filter-pill" style="padding:5px 11px; font-size:10px;" onclick="resendBuyerOrderEmail('${esc(o.id)}')">Resend Confirmation Email</button>
                                            </div>
                                        `;
                                })()}
                                    ${(o.shopOrders || [])
                                    .map(
                                        (so) => `
                                        <div style="padding:12px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border-hairline); margin-top:8px;">
                                            <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
                                                <span style="color:var(--gold-deep); font-size:12px; font-weight:600;">${esc(so.shopName)} &bull; ${esc(so.subOrderNumber)}</span>
                                                <span style="font-size:11px; color:var(--ink-soft);">Status: <strong>${esc(so.status)}</strong></span>
                                            </div>
                                            ${(so.items || [])
                                                .map(
                                                    (it) =>
                                                        `<div style="font-size:13px; color:var(--ink);">${esc(it.title)} &times; ${it.qty} — ${formatMoney(it.price * it.qty)}</div>`
                                                )
                                                .join('')}
                                        </div>
                                    `
                                    )
                                    .join('')}
                                </div>
                            `
                        )
                        .join('')}
                        </div>
                    `
                }
                </div>
            `
                : renderAccountSecurityForms(user)
            }
        `;
    }

    /* ================= SELLER PORTAL (SHOP CREATION + MANAGEMENT + EMAIL ALERTS) ================= */
    function renderSellerPortal() {
        const user = AppState.user;
        const shop = AppState.sellerShop;

        // If Seller has NOT created a shop yet -> Dedicated Shop Creation Form!
        if (!shop) {
            const shopCats = AppState.shopCategories;
            return `
                <div class="panel-card" style="border-color:var(--border-gold); max-width:860px; margin:0 auto;">
                    <span class="mp-kicker">Step 2 of Seller Onboarding</span>
                    <h2 style="font-family:'Italiana',serif; font-size:38px; color:var(--ink); margin-bottom:10px;">Create Your Shop / Atelier</h2>
                    <p style="font-size:14px; color:var(--ink-muted); margin-bottom:24px; line-height:1.65;">
                        Complete your shop details below to launch your storefront in the Éternelle marketplace. Every order placed on your shop will immediately send a detailed confirmation email to your shop alert inbox.
                    </p>

                    <form onsubmit="event.preventDefault(); submitCreateShop(this);">
                        <div class="grid-2">
                            <div class="field-group">
                                <label class="field-label">Shop / Atelier Name *</label>
                                <input type="text" name="name" required minlength="2" placeholder="e.g. Royal Sapphire Atelier" class="luxury-input" style="width:100%;">
                            </div>
                            <div class="field-group">
                                <label class="field-label">Shop Category *</label>
                                <select name="categoryId" required class="luxury-select" style="width:100%;">
                                    ${shopCats.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}
                                </select>
                            </div>
                        </div>

                        <div class="grid-2">
                            <div class="field-group">
                                <label class="field-label">Origin City / Country *</label>
                                <input type="text" name="origin" required placeholder="e.g. Karachi, Pakistan" class="luxury-input" style="width:100%;">
                            </div>
                            <div class="field-group">
                                <label class="field-label" style="color:var(--gold-deep);">Order Notification Email *</label>
                                <input type="email" name="contactEmail" required value="${esc(user.email || '')}" placeholder="orders@youratelier.com" class="luxury-input" style="width:100%; border-color:rgba(166,123,72,0.48);">
                            </div>
                        </div>

                        <div class="field-group">
                            <label class="field-label">Shop Story &amp; Description *</label>
                            <textarea name="description" rows="3" required minlength="10" placeholder="Describe your gemstones, metals, certifications, and craftsmanship..." class="luxury-input" style="width:100%;"></textarea>
                        </div>

                        <div class="grid-2">
                            <div class="field-group">
                                <label class="field-label">Specialties (comma-separated)</label>
                                <input type="text" name="specialties" placeholder="Swat Emeralds, 18K Gold, Silver 925" class="luxury-input" style="width:100%;">
                            </div>
                            <div class="field-group">
                                <label class="field-label">Studio Address</label>
                                <input type="text" name="address" placeholder="Shop #12, Luxury Plaza, Clifton" class="luxury-input" style="width:100%;">
                            </div>
                        </div>

                        <div class="field-group">
                            <label class="field-label">Contact Phone (Optional)</label>
                            <input type="tel" name="phone" value="${esc(user.phone || '')}" placeholder="+923001234567" class="luxury-input" style="width:100%;">
                        </div>
                        ${renderImageUploadField({ name: 'banner', label: 'Shop Banner Image (Upload or URL)', value: '', folder: 'shops' })}

                        <button type="submit" class="btn-gold" style="width:100%; padding:15px; margin-top:8px;">
                            Launch My Shop &rarr;
                        </button>
                    </form>
                </div>
            `;
        }

        const stats = AppState.sellerStats || {
            productCount: AppState.sellerProducts.length,
            totalOrders: AppState.sellerOrders.length,
            pendingOrders: 0,
            grossRevenue: 0,
            netPayout: 0,
            emailAlertsCount: AppState.notifications.length
        };
        const gw = AppState.emailGateway || {};

        let tabHtml = '';
        if (AppState.sellerTab === 'inventory') {
            tabHtml = `
                <div class="panel-card">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:20px;">
                        <div>
                            <h3 style="font-family:'Italiana',serif; font-size:28px; color:var(--ink);">Shop Inventory (${AppState.sellerProducts.length})</h3>
                            <p style="font-size:12px; color:var(--ink-muted);">Every piece published here appears immediately in your storefront for buyers.</p>
                        </div>
                        <button type="button" class="btn-gold" onclick="openProductFormModal()">+ Add New Product</button>
                    </div>
                    ${AppState.sellerProducts.length === 0
                    ? `<div style="text-align:center; padding:36px 16px; color:var(--ink-muted);">
                                <p style="margin-bottom:14px;">Your shop has no products yet. Publish your first piece so buyers can start ordering!</p>
                                <button type="button" class="btn-gold" onclick="openProductFormModal()">+ Publish First Piece</button>
                               </div>`
                    : `
                        <div class="products-grid">
                            ${AppState.sellerProducts
                        .map(
                            (p) => `
                                <div class="product-card">
                                    <div>
                                        <div class="product-media">
                                            <img src="${esc(p.image)}" onerror="this.src=JEWELRY_FALLBACK_SVG" alt="${esc(p.title)}">
                                            <span class="product-badge-left">${esc(p.metal)}</span>
                                            <span class="product-badge-right">Stock: ${p.stock}</span>
                                        </div>
                                        <div class="product-body">
                                            <span style="font-size:10px; color:var(--gold); text-transform:uppercase; letter-spacing:1.5px;">${esc(p.categoryName)} &bull; ${esc(p.carat)}</span>
                                            <h4 class="product-title">${esc(p.title)}</h4>
                                            <div class="product-meta">
                                                <span class="product-price">${formatMoney(p.price)}</span>
                                                <span class="product-cert">${esc(p.hallmark)}</span>
                                            </div>
                                        </div>
                                    </div>
                                    <div class="product-actions">
                                        <button type="button" class="btn-outline" onclick="openProductFormModal('${esc(p.id)}')">Edit</button>
                                        <button type="button" class="btn-outline" style="border-color:rgba(239,68,68,0.4); color:#b91c1c;" onclick="deleteSellerProduct('${esc(p.id)}', '${esc(p.title)}')">Remove</button>
                                    </div>
                                </div>
                            `
                        )
                        .join('')}
                        </div>
                    `
                }
                </div>
            `;
        } else if (AppState.sellerTab === 'orders') {
            tabHtml = `
                <div class="panel-card">
                    <h3 style="font-family:'Italiana',serif; font-size:28px; color:var(--ink); margin-bottom:16px;">Incoming Shop Orders (${AppState.sellerOrders.length})</h3>
                    ${AppState.sellerOrders.length === 0
                    ? `<p style="color:var(--ink-muted); padding:24px 0;">No orders placed on your shop yet. When a buyer orders your products, it will appear here and send an order alert email to <strong style="color:var(--gold-deep);">${esc(shop.contactEmail || user.email)}</strong>.</p>`
                    : `
                        <div style="display:flex; flex-direction:column; gap:14px;">
                            ${AppState.sellerOrders
                        .map((o) => {
                            const em = o.sellerEmailNotification || {};
                            const emCls = em.status === 'SENT' ? 'sent' : em.status === 'FAILED' ? 'failed' : 'ready';
                            return `
                                    <div class="order-card">
                                        <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:12px; margin-bottom:12px;">
                                            <div>
                                                <strong style="color:var(--ink); font-size:16px;">${esc(o.subOrderNumber)}</strong>
                                                <span style="font-size:12px; color:var(--ink-muted);"> (${esc(o.orderNumber)})</span>
                                                <div style="font-size:12px; color:var(--ink-muted); margin-top:2px;">${formatDate(o.createdAt)}</div>
                                            </div>
                                            <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                                                <span class="status-badge ${emCls}">Email Alert: ${esc(em.status || 'LOGGED')}</span>
                                                <select class="luxury-select" style="padding:6px 10px; font-size:12px;" onchange="updateSellerOrderStatus('${esc(o.id)}', this.value)">
                                                    ${['Processing', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled']
                                    .map((st) => `<option value="${st}" ${o.status === st ? 'selected' : ''}>${st}</option>`)
                                    .join('')}
                                                </select>
                                            </div>
                                        </div>

                                        <div class="grid-2" style="margin-bottom:12px; font-size:13px; color:var(--ink-soft);">
                                            <div>
                                                <div style="font-size:10px; color:var(--ink-muted); text-transform:uppercase; letter-spacing:1.2px;">Buyer Details</div>
                                                <div><strong>${esc(o.buyerName)}</strong></div>
                                                <div>${esc(o.buyerPhone)} &bull; ${esc(o.buyerEmail)}</div>
                                                <div style="color:var(--ink-muted);">${esc(o.shippingAddress)}</div>
                                                ${o.notes ? `<div style="color:var(--gold-deep); margin-top:4px;">Note: ${esc(o.notes)}</div>` : ''}
                                            </div>
                                            <div>
                                                <div style="font-size:10px; color:var(--ink-muted); text-transform:uppercase; letter-spacing:1.2px;">Order Items &amp; Payout</div>
                                                ${(o.items || [])
                                    .map((it) => `<div>${esc(it.title)} &times; ${it.qty} — ${formatMoney(it.price * it.qty)}</div>`)
                                    .join('')}
                                                <div style="margin-top:6px; color:var(--gold-deep); font-weight:600;">
                                                    Gross: ${formatMoney(o.grossAmount)} &bull; Net Payout: ${formatMoney(o.netPayout)}
                                                </div>
                                            </div>
                                        </div>

                                        ${em.error ? `<div style="padding:8px 10px; border-radius:10px; background:#fef2f2; border:1px solid rgba(239,68,68,0.45); color:#b91c1c; font-size:12px; margin-bottom:10px;">${esc(em.error)}</div>` : ''}

                                        <div style="display:flex; gap:10px; flex-wrap:wrap;">
                                            ${em.previewUrl
                                    ? `<a href="${esc(em.previewUrl)}" target="_blank" rel="noopener noreferrer" class="btn-email" style="text-decoration:none; padding:7px 14px; font-size:11px;">View Email Preview</a>`
                                    : ''
                                }
                                            <button type="button" class="filter-pill" onclick="resendSellerOrderEmail('${esc(o.id)}')">Resend Order Email</button>
                                        </div>
                                    </div>
                                `;
                        })
                        .join('')}
                        </div>
                    `
                }
                </div>
            `;
        } else if (AppState.sellerTab === 'emails') {
            tabHtml = `
                <div class="panel-card" style="border-color:rgba(197,159,93,0.4);">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:14px; margin-bottom:18px;">
                        <div>
                            <span class="mp-kicker">Email Order Notifications</span>
                            <h3 style="font-family:'Italiana',serif; font-size:28px; color:var(--ink);">Connected to ${esc(shop.contactEmail || user.email)}</h3>
                            <p style="font-size:13px; color:var(--ink-muted); margin-top:4px;">
                                Status: <strong style="color:var(--gold-deep);">${esc(gw.description || 'Active Email Delivery')}</strong>
                            </p>
                        </div>
                        <div style="display:flex; gap:10px; flex-wrap:wrap;">
                            <button type="button" class="btn-email" onclick="sendTestEmail()">Send Test Email</button>
                            ${AppState.unreadNotifications > 0
                    ? `<button type="button" class="filter-pill" onclick="markAllNotificationsRead()">Mark All Read</button>`
                    : ''
                }
                        </div>
                    </div>

                    ${AppState.notifications.length === 0
                    ? `<p style="color:var(--ink-muted);">No email alerts logged yet. Click "Send Test Email" above or place a test order from a Buyer account.</p>`
                    : `
                        <div style="display:flex; flex-direction:column; gap:12px;">
                            ${AppState.notifications
                        .map(
                            (n) => `
                                <div class="order-card" style="${!n.read ? 'border-color:rgba(197,159,93,0.5);' : ''}">
                                    <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:10px; margin-bottom:8px;">
                                        <div>
                                            <strong style="color:var(--ink);">${esc(n.title)}</strong>
                                            <div style="font-size:11px; color:var(--ink-muted);">To: <span style="color:var(--gold-deep);">${esc(n.recipientEmail)}</span> &bull; ${formatDate(n.createdAt)}</div>
                                        </div>
                                        <span class="status-badge ${n.deliveryStatus === 'SENT' ? 'sent' : n.deliveryStatus === 'FAILED' ? 'failed' : 'ready'}">${esc(n.deliveryStatus)}</span>
                                    </div>
                                    ${n.error ? `<div style="padding:10px 12px; border-radius:10px; background:#fef2f2; border:1px solid rgba(239,68,68,0.45); color:#b91c1c; font-size:12px; margin-bottom:10px;">${esc(n.error)}</div>` : ''}
                                    <pre class="email-preview-box" style="max-height:140px;">${esc(n.message)}</pre>
                                    ${n.previewUrl
                                    ? `<div style="margin-top:10px;"><a href="${esc(n.previewUrl)}" target="_blank" rel="noopener noreferrer" class="btn-email" style="text-decoration:none; padding:7px 14px; font-size:11px;">Open Email Preview &rarr;</a></div>`
                                    : ''
                                }
                                </div>
                            `
                        )
                        .join('')}
                        </div>
                    `
                }
                </div>
            `;
        } else {
            const shopCats = AppState.shopCategories;
            tabHtml = `
                <div class="panel-card">
                    <h3 style="font-family:'Italiana',serif; font-size:28px; color:var(--ink); margin-bottom:18px;">Shop Settings &amp; Email Alerts</h3>
                    <form onsubmit="event.preventDefault(); submitUpdateShop(this);">
                        <div class="grid-2">
                            <div class="field-group">
                                <label class="field-label">Shop Name *</label>
                                <input type="text" name="name" required value="${esc(shop.name)}" class="luxury-input" style="width:100%;">
                            </div>
                            <div class="field-group">
                                <label class="field-label">Shop Category *</label>
                                <select name="categoryId" required class="luxury-select" style="width:100%;">
                                    ${shopCats
                    .map((c) => `<option value="${esc(c.id)}" ${shop.categoryId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`)
                    .join('')}
                                </select>
                            </div>
                        </div>
                        <div class="grid-2">
                            <div class="field-group">
                                <label class="field-label">Origin City *</label>
                                <input type="text" name="origin" required value="${esc(shop.origin)}" class="luxury-input" style="width:100%;">
                            </div>
                            <div class="field-group">
                                <label class="field-label" style="color:var(--gold-deep);">Order Notification Email *</label>
                                <input type="email" name="contactEmail" required value="${esc(shop.contactEmail || user.email || '')}" class="luxury-input" style="width:100%; border-color:rgba(166,123,72,0.48);">
                            </div>
                        </div>
                        <div class="field-group">
                            <label class="field-label">Description *</label>
                            <textarea name="description" rows="3" required class="luxury-input" style="width:100%;">${esc(shop.description)}</textarea>
                        </div>
                        <div class="grid-2">
                            <div class="field-group">
                                <label class="field-label">Specialties (comma-separated)</label>
                                <input type="text" name="specialties" value="${esc((shop.specialties || []).join(', '))}" class="luxury-input" style="width:100%;">
                            </div>
                            <div class="field-group">
                                <label class="field-label">Studio Address</label>
                                <input type="text" name="address" value="${esc(shop.address || '')}" class="luxury-input" style="width:100%;">
                            </div>
                        </div>
                        <div class="field-group">
                            <label class="field-label">Contact Phone (Optional)</label>
                            <input type="tel" name="phone" value="${esc(shop.phone || '')}" placeholder="+923001234567" class="luxury-input" style="width:100%;">
                        </div>
                        ${renderImageUploadField({ name: 'banner', label: 'Shop Banner Image (Upload or URL)', value: shop.banner || '', folder: 'shops' })}
                        <button type="submit" class="btn-gold" style="padding:12px 24px;">Save Shop Settings</button>
                    </form>
                </div>
                ${renderAccountSecurityForms(user)}
            `;
        }

        return `
            <div class="kpi-grid">
                <div class="kpi-card">
                    <div class="field-label">Your Shop</div>
                    <strong style="font-size:20px; color:var(--ink);">${esc(shop.name)}</strong>
                    <div style="font-size:11px; color:var(--gold-deep); margin-top:4px;">${esc(shop.status)} &bull; ${esc(shop.origin)}</div>
                </div>
                <div class="kpi-card">
                    <div class="field-label">Gross Sales / Net Payout</div>
                    <strong style="font-size:20px; color:var(--gold-deep);">${formatMoney(stats.grossRevenue)}</strong>
                    <div style="font-size:11px; color:var(--ink-muted); margin-top:4px;">Net: ${formatMoney(stats.netPayout)}</div>
                </div>
                <div class="kpi-card">
                    <div class="field-label">Shop Orders</div>
                    <strong style="font-size:20px; color:var(--ink);">${stats.totalOrders}</strong>
                    <div style="font-size:11px; color:var(--gold-deep); margin-top:4px;">${stats.pendingOrders} Processing</div>
                </div>
                <div class="kpi-card">
                    <div class="field-label">Email Order Alerts</div>
                    <strong style="font-size:15px; color:var(--gold-deep); word-break:break-word;">${esc(shop.contactEmail || user.email)}</strong>
                    <div style="font-size:11px; color:var(--ink-muted); margin-top:4px;">${stats.emailAlertsCount || 0} Email Alert${(stats.emailAlertsCount || 0) === 1 ? '' : 's'} Logged</div>
                </div>
            </div>

            <div class="portal-tabs">
                <button type="button" class="filter-pill ${AppState.sellerTab === 'inventory' ? 'active' : ''}" onclick="AppState.sellerTab='inventory'; renderMarketplaceView();">Inventory (${AppState.sellerProducts.length})</button>
                <button type="button" class="filter-pill ${AppState.sellerTab === 'orders' ? 'active' : ''}" onclick="AppState.sellerTab='orders'; renderMarketplaceView();">Shop Orders (${AppState.sellerOrders.length})</button>
                <button type="button" class="filter-pill ${AppState.sellerTab === 'emails' ? 'active' : ''}" onclick="AppState.sellerTab='emails'; renderMarketplaceView();">Email Alerts (${AppState.notifications.length})</button>
                <button type="button" class="filter-pill ${AppState.sellerTab === 'settings' ? 'active' : ''}" onclick="AppState.sellerTab='settings'; renderMarketplaceView();">Shop Settings &amp; Security</button>
                <button type="button" class="filter-pill" onclick="AppRouter.go('categories', { category: 'All', shopSlug: '${esc(shop.slug)}' })">View Live Storefront &rarr;</button>
            </div>

            ${tabHtml}
        `;
    }

    function renderAccountSecurityForms(user) {
        return `
            <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap:20px;">
                <form class="panel-card" style="margin-bottom:0;" onsubmit="event.preventDefault(); submitProfileUpdate(this);">
                    <h3 style="font-family:'Italiana',serif; font-size:24px; color:var(--ink); margin-bottom:14px;">Account Profile</h3>
                    <div class="field-group">
                        <label class="field-label">Full Name</label>
                        <input type="text" name="name" required value="${esc(user.name)}" class="luxury-input" style="width:100%;">
                    </div>
                    <div class="field-group">
                        <label class="field-label">Phone Number</label>
                        <input type="tel" name="phone" value="${esc(user.phone || '')}" placeholder="+923001234567" class="luxury-input" style="width:100%;">
                    </div>
                    ${user.role === 'BUYER'
                ? `<div class="field-group">
                                <label class="field-label">Default Delivery Address</label>
                                <input type="text" name="shippingAddress" value="${esc(user.shippingAddress || '')}" class="luxury-input" style="width:100%;">
                               </div>`
                : ''
            }
                    <button type="submit" class="btn-gold">Update Profile</button>
                </form>

                <form class="panel-card" style="margin-bottom:0;" onsubmit="event.preventDefault(); submitPasswordChange(this);">
                    <h3 style="font-family:'Italiana',serif; font-size:24px; color:var(--ink); margin-bottom:14px;">Password &amp; Sessions</h3>
                    <div class="field-group">
                        <label class="field-label">Current Password</label>
                        <input type="password" name="currentPassword" required class="luxury-input" style="width:100%;">
                    </div>
                    <div class="field-group">
                        <label class="field-label">New Strong Password</label>
                        <input type="password" name="newPassword" required minlength="8" class="luxury-input" style="width:100%;">
                    </div>
                    <div class="field-group">
                        <label class="field-label">Confirm New Password</label>
                        <input type="password" name="confirmPassword" required minlength="8" class="luxury-input" style="width:100%;">
                    </div>
                    <div style="display:flex; gap:10px; flex-wrap:wrap;">
                        <button type="submit" class="btn-gold">Change Password</button>
                        <button type="button" class="btn-outline" style="flex:0 0 auto; border-color:rgba(239,68,68,0.45); color:#b91c1c;" onclick="logoutUser(true)">Sign Out All Devices</button>
                    </div>
                </form>
            </div>
        `;
    }

    /* ================= ADMIN GOVERNANCE PORTAL ================= */
    function renderAdminPortal() {
        const ov = AppState.adminOverview;
        if (!ov) return `<div class="panel-card">Loading governance data...</div>`;
        const k = ov.kpis;
        const allShops = ov.shops || [];
        const allProducts = AppState.adminProducts || [];
        const allUsers = AppState.adminUsers || [];

        let tabContent = '';
        if (AppState.adminTab === 'shops') {
            const sq = (AppState.adminShopSearch || '').trim().toLowerCase();
            const filteredShops = allShops.filter(
                (s) =>
                    !sq ||
                    (s.name || '').toLowerCase().includes(sq) ||
                    (s.origin || '').toLowerCase().includes(sq) ||
                    (s.ownerName || '').toLowerCase().includes(sq) ||
                    (s.categoryName || '').toLowerCase().includes(sq)
            );
            tabContent = `
                <div class="panel-card">
                    <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:12px; margin-bottom:18px;">
                        <div>
                            <h3 style="font-family:'Italiana',serif; font-size:28px; color:var(--ink);">All Registered Shops (${filteredShops.length})</h3>
                            <p style="font-size:12px; color:var(--ink-muted);">Verify, edit, suspend, or permanently delete any shop across the marketplace.</p>
                        </div>
                        <input id="admin-shop-search" type="text" class="luxury-input" placeholder="Search shops, city, owner..." value="${esc(AppState.adminShopSearch)}" oninput="AppState.adminShopSearch=this.value; renderMarketplaceView();">
                    </div>
                    ${filteredShops.length === 0
                    ? `<p style="color:var(--ink-muted); padding:16px 0;">No shops match your search.</p>`
                    : `
                        <div style="display:flex; flex-direction:column; gap:12px;">
                            ${filteredShops
                        .map(
                            (s) => `
                                <div class="order-card" style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:14px;">
                                    <div style="display:flex; gap:14px; align-items:center; flex:1; min-width:240px;">
                                        <img src="${esc(s.banner)}" onerror="this.src=JEWELRY_FALLBACK_SVG" alt="${esc(s.name)}" style="width:62px; height:62px; border-radius:12px; object-fit:cover; border:1px solid rgba(197,159,93,0.28);">
                                        <div>
                                            <strong style="color:var(--ink); font-size:16px;">${esc(s.name)}</strong>
                                            <span class="status-badge ${s.status === 'VERIFIED' ? 'sent' : s.status === 'SUSPENDED' ? 'failed' : 'ready'}" style="margin-left:8px;">${esc(s.status)}</span>
                                            <div style="font-size:12px; color:var(--ink-muted); margin-top:4px;">
                                                ${esc(s.categoryName || 'Uncategorized')} &bull; ${esc(s.origin)} &bull; ${s.productCount || 0} Piece${s.productCount === 1 ? '' : 's'}
                                            </div>
                                            <div style="font-size:12px; color:var(--ink-muted); margin-top:2px;">
                                                Owner: <span style="color:var(--ink-soft);">${esc(s.ownerName || 'N/A')}</span> (${esc(s.ownerEmail || '')}) &bull;
                                                Order Email: <span style="color:var(--gold-deep);">${esc(s.contactEmail || s.ownerEmail || 'N/A')}</span>
                                            </div>
                                        </div>
                                    </div>
                                    <div style="display:flex; gap:7px; flex-wrap:wrap;">
                                        <button type="button" class="filter-pill ${s.status === 'VERIFIED' ? 'active' : ''}" onclick="adminSetShopStatus('${esc(s.id)}', 'VERIFIED')">Verify</button>
                                        <button type="button" class="filter-pill ${s.status === 'SUSPENDED' ? 'active' : ''}" onclick="adminSetShopStatus('${esc(s.id)}', 'SUSPENDED')">Suspend</button>
                                        <button type="button" class="filter-pill" style="border-color:var(--border-gold); color:var(--gold-bright);" onclick="openAdminEditShopModal('${esc(s.id)}')">Edit Shop</button>
                                        <button type="button" class="filter-pill" style="border-color:rgba(239,68,68,0.45); color:#b91c1c;" onclick="adminDeleteShop('${esc(s.id)}', '${esc(s.name)}', ${s.productCount || 0})">Delete</button>
                                    </div>
                                </div>
                            `
                        )
                        .join('')}
                        </div>
                    `
                }
                </div>
            `;
        } else if (AppState.adminTab === 'products') {
            const pq = (AppState.adminProductSearch || '').trim().toLowerCase();
            const filteredProducts = allProducts.filter((p) => {
                const matchShop = !AppState.adminProductShopFilter || p.shopId === AppState.adminProductShopFilter;
                const matchStatus = AppState.adminProductStatusFilter === 'ALL' || p.status === AppState.adminProductStatusFilter;
                const matchQ =
                    !pq ||
                    (p.title || '').toLowerCase().includes(pq) ||
                    (p.shopName || '').toLowerCase().includes(pq) ||
                    (p.metal || '').toLowerCase().includes(pq) ||
                    (p.hallmark || '').toLowerCase().includes(pq);
                return matchShop && matchStatus && matchQ;
            });

            tabContent = `
                <div class="panel-card">
                    <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:12px; margin-bottom:18px;">
                        <div>
                            <h3 style="font-family:'Italiana',serif; font-size:28px; color:var(--ink);">All Products Across All Shops (${filteredProducts.length})</h3>
                            <p style="font-size:12px; color:var(--ink-muted);">Edit pricing, stock, shop assignment, moderation status, or permanently delete any product.</p>
                        </div>
                        <div class="filter-inputs">
                            <input id="admin-product-search" type="text" class="luxury-input" placeholder="Search title, shop, hallmark..." value="${esc(AppState.adminProductSearch)}" oninput="AppState.adminProductSearch=this.value; renderMarketplaceView();">
                            <select class="luxury-select" onchange="AppState.adminProductShopFilter=this.value; renderMarketplaceView();">
                                <option value="">All Shops</option>
                                ${allShops
                    .map(
                        (s) =>
                            `<option value="${esc(s.id)}" ${AppState.adminProductShopFilter === s.id ? 'selected' : ''}>${esc(s.name)}</option>`
                    )
                    .join('')}
                            </select>
                            <select class="luxury-select" onchange="AppState.adminProductStatusFilter=this.value; renderMarketplaceView();">
                                <option value="ALL" ${AppState.adminProductStatusFilter === 'ALL' ? 'selected' : ''}>All Statuses</option>
                                <option value="APPROVED" ${AppState.adminProductStatusFilter === 'APPROVED' ? 'selected' : ''}>APPROVED</option>
                                <option value="FLAGGED" ${AppState.adminProductStatusFilter === 'FLAGGED' ? 'selected' : ''}>FLAGGED</option>
                                <option value="DELISTED" ${AppState.adminProductStatusFilter === 'DELISTED' ? 'selected' : ''}>DELISTED</option>
                            </select>
                        </div>
                    </div>

                    ${filteredProducts.length === 0
                    ? `<p style="color:var(--ink-muted); padding:16px 0;">No products match your filters.</p>`
                    : `
                        <div style="display:flex; flex-direction:column; gap:10px;">
                            ${filteredProducts
                        .map(
                            (p) => `
                                <div class="order-card" style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:14px;">
                                    <div style="display:flex; gap:14px; align-items:center; flex:1; min-width:240px;">
                                        <img src="${esc(p.image)}" onerror="this.src=JEWELRY_FALLBACK_SVG" alt="${esc(p.title)}" style="width:60px; height:60px; border-radius:12px; object-fit:cover;">
                                        <div>
                                            <strong style="color:var(--ink); font-size:15px;">${esc(p.title)}</strong>
                                            <span class="status-badge ${p.status === 'APPROVED' ? 'sent' : p.status === 'DELISTED' ? 'failed' : 'ready'}" style="margin-left:8px;">${esc(p.status)}</span>
                                            <div style="font-size:12px; color:var(--ink-muted); margin-top:3px;">
                                                Shop: <strong style="color:var(--gold-deep);">${esc(p.shopName || 'Unassigned')}</strong> &bull;
                                                ${esc(p.categoryName || 'Uncategorized')} &bull; ${esc(p.metal)} &bull; ${esc(p.carat)}
                                            </div>
                                            <div style="font-size:12px; color:var(--ink-soft); margin-top:2px;">
                                                <strong style="color:var(--gold-deep);">${formatMoney(p.price)}</strong> &bull;
                                                Stock: <strong>${p.stock}</strong> &bull; Hallmark: ${esc(p.hallmark)}
                                            </div>
                                        </div>
                                    </div>
                                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                                        <button type="button" class="filter-pill" style="border-color:var(--border-gold); color:var(--gold-bright);" onclick="openAdminEditProductModal('${esc(p.id)}')">Edit Product</button>
                                        <button type="button" class="filter-pill" style="border-color:rgba(239,68,68,0.45); color:#b91c1c;" onclick="adminDeleteProduct('${esc(p.id)}', '${esc(p.title)}')">Delete</button>
                                    </div>
                                </div>
                            `
                        )
                        .join('')}
                        </div>
                    `
                }
                </div>
            `;
        } else if (AppState.adminTab === 'categories') {
            tabContent = `
                <div class="panel-card">
                    <h3 style="font-family:'Italiana',serif; font-size:28px; color:var(--ink); margin-bottom:16px;">Create New Category</h3>
                    <form onsubmit="event.preventDefault(); adminCreateCategory(this);" style="margin-bottom:24px;">
                        <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap:12px; align-items:end; margin-bottom:12px;">
                            <div><label class="field-label">Name *</label><input type="text" name="name" required placeholder="Watches" class="luxury-input" style="width:100%;"></div>
                            <div><label class="field-label">Type *</label><select name="type" class="luxury-select" style="width:100%;"><option value="PRODUCT">Product Category</option><option value="SHOP">Shop Category</option></select></div>
                            <div><label class="field-label">Display Label</label><input type="text" name="label" placeholder="Haute Horlogerie" class="luxury-input" style="width:100%;"></div>
                            <div><label class="field-label">Subtitle</label><input type="text" name="subtitle" placeholder="Swiss mechanical pieces" class="luxury-input" style="width:100%;"></div>
                        </div>
                        <div style="display:flex; gap:12px; align-items:flex-end; flex-wrap:wrap;">
                            <div style="flex:1; min-width:260px;">${renderImageUploadField({ name: 'image', label: 'Category Cover Image (Upload or URL)', value: '', folder: 'categories' })}</div>
                            <button type="submit" class="btn-gold" style="height:44px; margin-bottom:16px;">+ Add Category</button>
                        </div>
                    </form>

                    <div style="display:flex; flex-direction:column; gap:10px;">
                        ${AppState.adminCategories
                    .map(
                        (c) => `
                            <div class="order-card" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
                                <div style="display:flex; gap:12px; align-items:center;">
                                    <img src="${esc(c.image)}" onerror="this.src=JEWELRY_FALLBACK_SVG" alt="${esc(c.name)}" style="width:48px; height:48px; border-radius:10px; object-fit:cover;">
                                    <div>
                                        <strong style="color:var(--ink);">${esc(c.name)}</strong>
                                        <span class="filter-pill" style="margin-left:8px; padding:3px 9px;">${esc(c.type)}</span>
                                        <span class="status-badge ${c.isActive ? 'sent' : 'ready'}" style="margin-left:6px;">${c.isActive ? 'Active' : 'Archived'}</span>
                                        <div style="font-size:12px; color:var(--ink-muted); margin-top:4px;">${esc(c.label)} &bull; ${c.itemCount || 0} linked &bull; Order: ${c.sortOrder ?? 0}</div>
                                    </div>
                                </div>
                                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                                    <button type="button" class="filter-pill" style="border-color:var(--border-gold); color:var(--gold-bright);" onclick="openAdminEditCategoryModal('${esc(c.id)}')">Edit</button>
                                    <button type="button" class="filter-pill" onclick="adminToggleCategory('${esc(c.id)}', ${!c.isActive})">${c.isActive ? 'Archive' : 'Restore'}</button>
                                    <button type="button" class="filter-pill" style="border-color:rgba(239,68,68,0.45); color:#b91c1c;" onclick="openAdminDeleteCategoryModal('${esc(c.id)}')">Delete</button>
                                </div>
                            </div>
                        `
                    )
                    .join('')}
                    </div>
                </div>
            `;
        } else if (AppState.adminTab === 'users') {
            const uq = (AppState.adminUserSearch || '').trim().toLowerCase();
            const filteredUsers = allUsers.filter((u) => {
                const matchRole = AppState.adminUserRoleFilter === 'ALL' || u.role === AppState.adminUserRoleFilter;
                const matchStatus = AppState.adminUserStatusFilter === 'ALL' || u.status === AppState.adminUserStatusFilter;
                const matchQ =
                    !uq ||
                    (u.name || '').toLowerCase().includes(uq) ||
                    (u.email || '').toLowerCase().includes(uq) ||
                    (u.phone || '').toLowerCase().includes(uq) ||
                    (u.shopName || '').toLowerCase().includes(uq);
                return matchRole && matchStatus && matchQ;
            });

            tabContent = `
                <div class="panel-card">
                    <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:12px; margin-bottom:18px;">
                        <div>
                            <h3 style="font-family:'Italiana',serif; font-size:28px; color:var(--ink);">User Management System (${filteredUsers.length} / ${allUsers.length})</h3>
                            <p style="font-size:12px; color:var(--ink-muted);">Manage Buyers, Sellers, and Admins — promote any user to Admin, create new Admins, edit profiles, Ban/Unban, or permanently Delete.</p>
                        </div>
                        <button type="button" class="btn-gold" onclick="openAdminCreateUserModal()">+ Create Admin / User</button>
                    </div>

                    <div class="filter-toolbar" style="margin-bottom:20px;">
                        <div class="pill-group">
                            ${[
                    ['ALL', `All (${allUsers.length})`],
                    ['BUYER', `Buyers (${k.buyersCount || 0})`],
                    ['SELLER', `Sellers (${k.sellersCount || 0})`],
                    ['ADMIN', `Admins (${k.adminsCount || 0})`]
                ]
                    .map(
                        ([val, lbl]) => `
                                <button type="button" class="filter-pill ${AppState.adminUserRoleFilter === val ? 'active' : ''}" onclick="AppState.adminUserRoleFilter='${val}'; renderMarketplaceView();">${lbl}</button>
                            `
                    )
                    .join('')}
                        </div>
                        <div class="filter-inputs">
                            <input id="admin-user-search" type="text" class="luxury-input" placeholder="Search name, email, shop, phone..." value="${esc(AppState.adminUserSearch)}" oninput="AppState.adminUserSearch=this.value; renderMarketplaceView();">
                            <select class="luxury-select" onchange="AppState.adminUserStatusFilter=this.value; renderMarketplaceView();">
                                <option value="ALL" ${AppState.adminUserStatusFilter === 'ALL' ? 'selected' : ''}>All Statuses</option>
                                <option value="ACTIVE" ${AppState.adminUserStatusFilter === 'ACTIVE' ? 'selected' : ''}>ACTIVE</option>
                                <option value="BANNED" ${AppState.adminUserStatusFilter === 'BANNED' ? 'selected' : ''}>BANNED</option>
                                <option value="SUSPENDED" ${AppState.adminUserStatusFilter === 'SUSPENDED' ? 'selected' : ''}>SUSPENDED</option>
                            </select>
                        </div>
                    </div>

                    ${filteredUsers.length === 0
                    ? `<p style="color:var(--ink-muted); padding:16px 0;">No users match your filters.</p>`
                    : `
                        <div style="display:flex; flex-direction:column; gap:10px;">
                            ${filteredUsers
                        .map((u) => {
                            const isSelf = u.id === AppState.user.id;
                            const statusCls = u.status === 'ACTIVE' ? 'sent' : u.status === 'BANNED' ? 'failed' : 'ready';
                            return `
                                    <div class="order-card" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; ${u.status === 'BANNED' ? 'border-color:rgba(239,68,68,0.45);' : ''}">
                                        <div style="flex:1; min-width:240px;">
                                            <strong style="color:var(--ink); font-size:15px;">${esc(u.name)}</strong>
                                            <span class="filter-pill active" style="margin-left:8px; padding:3px 9px;">${esc(u.role)}</span>
                                            <span class="status-badge ${statusCls}" style="margin-left:6px;">${esc(u.status)}</span>
                                            <div style="font-size:12px; color:var(--ink-muted); margin-top:4px;">
                                                ${esc(u.email)}
                                                ${u.phone ? ` &bull; <span style="color:var(--ink-soft);">Phone: ${esc(u.phone)}</span>` : ''}
                                                ${u.shopName ? ` &bull; Shop: <strong style="color:var(--gold-deep);">${esc(u.shopName)}</strong>` : ''}
                                            </div>
                                            ${u.status === 'BANNED' && u.banReason ? `<div style="font-size:11px; color:#b91c1c; margin-top:4px;">Ban Reason: ${esc(u.banReason)}</div>` : ''}
                                        </div>
                                        <div style="display:flex; gap:7px; flex-wrap:wrap; align-items:center;">
                                            ${isSelf
                                    ? `<button type="button" class="filter-pill" onclick="openAdminEditUserModal('${esc(u.id)}')">Edit Self</button>
                                                       <span style="font-size:11px; color:var(--ink-muted);">Current Session</span>`
                                    : `
                                                    ${u.role !== 'ADMIN'
                                        ? `<button type="button" class="filter-pill" style="border-color:rgba(197,159,93,0.55); color:var(--gold-deep);" onclick="adminChangeUserRole('${esc(u.id)}', '${esc(u.name)}', 'ADMIN')">Make Admin</button>`
                                        : `<button type="button" class="filter-pill" onclick="adminChangeUserRole('${esc(u.id)}', '${esc(u.name)}', 'BUYER')">Demote to Buyer</button>`
                                    }
                                                    <button type="button" class="filter-pill" onclick="openAdminEditUserModal('${esc(u.id)}')">Edit</button>
                                                    ${u.status === 'BANNED'
                                        ? `<button type="button" class="filter-pill" style="border-color:rgba(37,211,102,0.5); color:#15803d;" onclick="adminSetUserStatus('${esc(u.id)}', 'ACTIVE')">Unban</button>`
                                        : `<button type="button" class="filter-pill" style="border-color:rgba(245,158,11,0.55); color:#92400e;" onclick="openAdminBanUserModal('${esc(u.id)}', '${esc(u.name)}')">Ban</button>`
                                    }
                                                    <button type="button" class="filter-pill" style="border-color:rgba(239,68,68,0.5); color:#b91c1c;" onclick="adminDeleteUser('${esc(u.id)}', '${esc(u.name)}', '${esc(u.shopName || '')}')">Delete</button>
                                                `
                                }
                                        </div>
                                    </div>
                                `;
                        })
                        .join('')}
                        </div>
                    `
                }
                </div>
            `;
        } else if (AppState.adminTab === 'orders') {
            tabContent = `
                <div class="panel-card">
                    <h3 style="font-family:'Italiana',serif; font-size:28px; color:var(--ink); margin-bottom:16px;">Platform Orders (${AppState.adminOrders.length})</h3>
                    <div style="display:flex; flex-direction:column; gap:10px;">
                        ${AppState.adminOrders
                    .map(
                        (o) => `
                            <div class="order-card" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                                <div>
                                    <strong style="color:var(--ink);">${esc(o.subOrderNumber)}</strong> (${esc(o.shopName)})
                                    <div style="font-size:12px; color:var(--ink-muted);">Buyer: ${esc(o.buyerName)} &bull; ${formatDate(o.createdAt)} &bull; Email Alert: ${esc(o.sellerEmailNotification?.status || 'N/A')}</div>
                                </div>
                                <div>
                                    <strong style="color:var(--gold-deep); margin-right:10px;">${formatMoney(o.grossAmount)}</strong>
                                    <span class="filter-pill active">${esc(o.status)}</span>
                                </div>
                            </div>
                        `
                    )
                    .join('')}
                    </div>
                </div>
            `;
        } else {
            tabContent = `
                <div class="panel-card">
                    <h3 style="font-family:'Italiana',serif; font-size:28px; color:var(--ink); margin-bottom:16px;">Commission &amp; Platform Settings</h3>
                    <form onsubmit="event.preventDefault(); adminSaveSettings(this);" class="grid-2" style="max-width:520px;">
                        <div class="field-group">
                            <label class="field-label">Commission Rate (%)</label>
                            <input type="number" step="0.1" min="0" max="50" name="commissionRate" value="${ov.settings.commissionRate}" class="luxury-input" style="width:100%;">
                        </div>
                        <div class="field-group">
                            <label class="field-label">Listing Fee ($)</label>
                            <input type="number" step="1" min="0" name="listingFee" value="${ov.settings.listingFee}" class="luxury-input" style="width:100%;">
                        </div>
                        <div><button type="submit" class="btn-gold">Save Settings</button></div>
                    </form>
                </div>
                ${renderAccountSecurityForms(AppState.user)}
                <div class="panel-card" style="margin-top:20px;">
                    <h3 style="font-family:'Italiana',serif; font-size:24px; color:var(--ink); margin-bottom:12px;">Recent Audit Logs</h3>
                    <div style="display:flex; flex-direction:column; gap:8px; font-size:12px;">
                        ${(ov.recentLogs || [])
                    .map(
                        (l) => `
                            <div style="padding:10px 12px; border-radius:10px; background:var(--bg-subtle); border:1px solid var(--border-hairline);">
                                <strong style="color:var(--gold-deep);">${esc(l.action)}</strong> — ${esc(l.actorName)} (${esc(l.actorRole)}) &bull; ${esc(l.targetLabel)}
                                <div style="color:var(--ink-muted); margin-top:2px;">${esc(l.details)} &bull; ${formatDate(l.createdAt)}</div>
                            </div>
                        `
                    )
                    .join('')}
                    </div>
                </div>
            `;
        }

        return `
            <div class="kpi-grid">
                <div class="kpi-card"><div class="field-label">Platform GMV</div><strong style="font-size:22px; color:var(--gold-deep);">${formatMoney(k.gmv)}</strong></div>
                <div class="kpi-card">
                    <div class="field-label">Users (B / S / A)</div>
                    <strong style="font-size:20px; color:var(--ink);">${k.usersCount} (${k.buyersCount}B / ${k.sellersCount}S / ${k.adminsCount || 1}A)</strong>
                    ${k.bannedUsersCount ? `<div style="font-size:11px; color:#b91c1c; margin-top:3px;">${k.bannedUsersCount} Banned</div>` : ''}
                </div>
                <div class="kpi-card"><div class="field-label">Shops (Verified / Total)</div><strong style="font-size:22px; color:var(--ink);">${k.verifiedShops} / ${k.totalShops}</strong></div>
                <div class="kpi-card"><div class="field-label">Products / Categories</div><strong style="font-size:22px; color:var(--gold-deep);">${k.productsCount} / ${k.categoriesCount}</strong></div>
            </div>

            <div class="portal-tabs">
                <button type="button" class="filter-pill ${AppState.adminTab === 'shops' ? 'active' : ''}" onclick="AppState.adminTab='shops'; renderMarketplaceView();">Shops (${allShops.length})</button>
                <button type="button" class="filter-pill ${AppState.adminTab === 'products' ? 'active' : ''}" onclick="AppState.adminTab='products'; renderMarketplaceView();">Products (${allProducts.length})</button>
                <button type="button" class="filter-pill ${AppState.adminTab === 'categories' ? 'active' : ''}" onclick="AppState.adminTab='categories'; renderMarketplaceView();">Categories (${AppState.adminCategories.length})</button>
                <button type="button" class="filter-pill ${AppState.adminTab === 'users' ? 'active' : ''}" onclick="AppState.adminTab='users'; renderMarketplaceView();">Users (${allUsers.length})</button>
                <button type="button" class="filter-pill ${AppState.adminTab === 'orders' ? 'active' : ''}" onclick="AppState.adminTab='orders'; renderMarketplaceView();">Orders (${AppState.adminOrders.length})</button>
                <button type="button" class="filter-pill ${AppState.adminTab === 'settings' ? 'active' : ''}" onclick="AppState.adminTab='settings'; renderMarketplaceView();">Settings &amp; Audit</button>
            </div>

            ${tabContent}
        `;
    }

    /* ================= SHARED SITE FOOTER & HOME SCROLL MARKETPLACE ================= */
    function renderSiteFooter() {
        const year = new Date().getFullYear();
        const catsCount = AppState.productCategories.length || 4;
        const shopsCount = AppState.shops.length;
        const prodsCount = AppState.products.length;
        const user = AppState.user;

        return `
            <footer class="site-footer">
                <div class="site-footer-inner">
                    <div class="footer-grid">
                        <div>
                            <img src="/assets/logo.png" alt="Eternelle Jewelry Marketplace" class="footer-logo-img">
                            <p style="font-size:13.5px; line-height:1.7; color:var(--ink-soft); max-width:340px;">
                                A curated multi-vendor maison uniting certified natural gemstones, 18K goldsmiths, platinum studios, and hallmarked Silver 925 artisans under one roof.
                            </p>
                            <div class="footer-trust-pills">
                                <span class="footer-trust-pill">Certified Provenance</span>
                                <span class="footer-trust-pill">Insured Delivery</span>
                                <span class="footer-trust-pill">Email Verified Accounts</span>
                            </div>
                        </div>

                        <div>
                            <h4 class="footer-heading">Explore</h4>
                            <ul class="footer-links">
                                <li><button type="button" class="footer-link-btn" onclick="AppRouter.go('showcase', { slide: 0 })">Home &amp; 3D Ring Showcase</button></li>
                                <li><button type="button" class="footer-link-btn" onclick="AppRouter.go('categories', { category: 'All', shopSlug: '' })">All Product Categories (${catsCount})</button></li>
                                <li><button type="button" class="footer-link-btn" onclick="AppRouter.go('shops')">Verified Shops &amp; Ateliers${shopsCount ? ` (${shopsCount})` : ''}</button></li>
                                <li><button type="button" class="footer-link-btn" onclick="AppRouter.go('cart')">Shopping Cart</button></li>
                            </ul>
                        </div>

                        <div>
                            <h4 class="footer-heading">Portals &amp; Sellers</h4>
                            <ul class="footer-links">
                                ${user
                ? `<li><button type="button" class="footer-link-btn" onclick="AppRouter.go('dashboard')">My ${esc(user.role)} Portal</button></li>
                                           <li><button type="button" class="footer-link-btn" onclick="logoutUser(false)">Sign Out</button></li>`
                : `<li><button type="button" class="footer-link-btn" onclick="AppRouter.go('auth', { authTab: 'login' })">Sign In to Account</button></li>
                                           <li><button type="button" class="footer-link-btn" onclick="AppRouter.go('auth', { authTab: 'register', registerRole: 'BUYER' })">Create Buyer Account</button></li>
                                           <li><button type="button" class="footer-link-btn" onclick="AppRouter.go('auth', { authTab: 'register', registerRole: 'SELLER' })">Open Your Jewelry Shop</button></li>`
            }
                            </ul>
                        </div>

                        <div>
                            <h4 class="footer-heading">Maison Concierge</h4>
                            <p style="font-size:13.5px; line-height:1.65; color:var(--ink-soft); margin-bottom:10px;">
                                Every order triggers instant email confirmation to both buyer and boutique for transparent, insured fulfillment.
                            </p>
                            <div style="font-size:12.5px; color:var(--ink-muted); line-height:1.8;">
                                <div>Curated Pieces Live: <strong style="color:var(--gold-deep);">${prodsCount}</strong></div>
                                <div>Verified Boutiques: <strong style="color:var(--gold-deep);">${shopsCount}</strong></div>
                                <div>Support: <strong style="color:var(--ink);">concierge@eternelle.pk</strong></div>
                            </div>
                        </div>
                    </div>

                    <div class="footer-bottom">
                        <div>&copy; ${year} Eternelle Jewelry Marketplace. All rights reserved.</div>
                        <div>Crafted for Fine Gemstones, 18K Gold, Platinum &amp; Hallmarked Silver 925.</div>
                    </div>
                </div>
            </footer>
        `;
    }

    window.setHomeCategoryFilter = function setHomeCategoryFilter(slug) {
        AppState.homeCategoryFilter = slug;
        renderHomeMarketplaceSection();
    };

    function renderHomeMarketplaceSection() {
        const container = document.getElementById('home-marketplace');
        if (!container) return;

        const cats = AppState.productCategories || [];
        const allProducts = AppState.products || [];
        const shops = AppState.shops || [];
        const canBuy = !AppState.user || AppState.user.role === 'BUYER';
        const activeCat = AppState.homeCategoryFilter || 'All';

        const filteredProducts =
            activeCat === 'All'
                ? allProducts
                : allProducts.filter((p) => p.categorySlug === activeCat || p.categoryName === activeCat);

        container.innerHTML = `
            <div class="mp-container">
                <!-- 1. All Product Categories -->
                <div class="home-section-block">
                    <div class="home-section-head">
                        <div>
                            <span class="mp-kicker">Explore by Category</span>
                            <h2 class="mp-title">Curated Categories</h2>
                            <p class="mp-subtitle">Browse every jewelry category crafted across our verified houses and independent ateliers.</p>
                        </div>
                        <button type="button" class="icon-pill-btn" onclick="AppRouter.go('categories', { category: 'All', shopSlug: '' })">Full Catalog &rarr;</button>
                    </div>

                    ${cats.length === 0
                ? `<div class="panel-card" style="text-align:center; padding:40px;"><div class="spinner-gold"></div><p style="color:var(--ink-muted); margin-top:12px;">Loading categories...</p></div>`
                : `
                        <div class="category-cards-grid">
                            ${cats
                    .map((cat) => {
                        const isSel = activeCat === cat.slug;
                        return `
                                        <button type="button" class="category-card ${isSel ? 'selected' : ''}" onclick="setHomeCategoryFilter('${isSel ? 'All' : esc(cat.slug)}')">
                                            <img src="${esc(cat.image)}" onerror="this.src=JEWELRY_FALLBACK_SVG" alt="${esc(cat.label || cat.name)}">
                                            <div class="category-card-scrim"></div>
                                            <div class="category-card-body">
                                                <span class="category-card-count">${cat.itemCount || 0} Piece${cat.itemCount === 1 ? '' : 's'}</span>
                                                <div class="category-card-name">${esc(cat.label || cat.name)}</div>
                                            </div>
                                        </button>
                                    `;
                    })
                    .join('')}
                        </div>
                    `
            }
                </div>

                <!-- 2. All Products -->
                <div class="home-section-block">
                    <div class="home-section-head">
                        <div>
                            <span class="mp-kicker">Haute Joaillerie &amp; Natural Gemstones</span>
                            <h2 class="mp-title">All Creations (${filteredProducts.length})</h2>
                            <p class="mp-subtitle">Select any piece to inspect provenance, carat weight, and order directly from its boutique.</p>
                        </div>
                        <div class="pill-group">
                            <button type="button" class="filter-pill ${activeCat === 'All' ? 'active' : ''}" onclick="setHomeCategoryFilter('All')">All</button>
                            ${cats
                .map(
                    (cat) => `
                                    <button type="button" class="filter-pill ${activeCat === cat.slug ? 'active' : ''}" onclick="setHomeCategoryFilter('${esc(cat.slug)}')">${esc(cat.name)}</button>
                                `
                )
                .join('')}
                        </div>
                    </div>

                    ${filteredProducts.length === 0
                ? `
                        <div class="panel-card" style="text-align:center; padding:48px 24px;">
                            <p style="color:var(--ink-muted); margin-bottom:14px;">No creations available in this category yet.</p>
                            <button type="button" class="btn-gold" onclick="setHomeCategoryFilter('All')">Show All Creations</button>
                        </div>
                    `
                : `
                        <div class="products-grid">
                            ${filteredProducts
                    .map(
                        (p) => `
                                <article class="product-card">
                                    <div>
                                        <div class="product-media" style="cursor:pointer;" onclick="viewProduct('${esc(p.id)}')">
                                            <img src="${esc(p.image)}" onerror="this.src=JEWELRY_FALLBACK_SVG" alt="${esc(p.title)}">
                                            <span class="product-badge-left">${esc(p.metal)}</span>
                                            <span class="product-badge-right">${esc(p.carat)}</span>
                                        </div>
                                        <div class="product-body">
                                            <button type="button" class="product-shop-link" onclick="AppRouter.go('categories', { category: 'All', shopSlug: '${esc(p.shopSlug)}' })">${esc(p.shopName)}</button>
                                            <h3 class="product-title" style="cursor:pointer;" onclick="viewProduct('${esc(p.id)}')">${esc(p.title)}</h3>
                                            <div class="product-meta">
                                                <span class="product-price">${formatMoney(p.price)}</span>
                                                <span class="product-cert">${esc(p.hallmark)} &bull; ${p.stock > 0 ? `${p.stock} in stock` : 'Sold Out'}</span>
                                            </div>
                                        </div>
                                    </div>
                                    <div class="product-actions">
                                        <button type="button" class="btn-outline" onclick="viewProduct('${esc(p.id)}')">View Product</button>
                                        ${canBuy
                                ? `<button type="button" class="btn-gold" ${p.stock <= 0 ? 'disabled' : ''} onclick="addToBag('${esc(p.id)}', 1, 'cart')">${p.stock > 0 ? 'Add to Cart' : 'Sold Out'}</button>`
                                : `<button type="button" class="btn-outline" onclick="AppRouter.go('dashboard')">Portal</button>`
                            }
                                    </div>
                                </article>
                            `
                    )
                    .join('')}
                        </div>
                    `
            }
                </div>

                <!-- 3. All Verified Shops & Ateliers -->
                <div class="home-section-block" style="margin-bottom:24px;">
                    <div class="home-section-head">
                        <div>
                            <span class="mp-kicker">Independent Maisons</span>
                            <h2 class="mp-title">Shops &amp; Ateliers (${shops.length})</h2>
                            <p class="mp-subtitle">Every boutique is independently verified and ships with insured delivery and email order tracking.</p>
                        </div>
                        <div style="display:flex; gap:10px; flex-wrap:wrap;">
                            ${!AppState.user
                ? `<button type="button" class="btn-gold" onclick="AppRouter.go('auth', { authTab: 'register', registerRole: 'SELLER' })">+ Open Your Shop</button>`
                : ''
            }
                            <button type="button" class="icon-pill-btn" onclick="AppRouter.go('shops')">All Shops &rarr;</button>
                        </div>
                    </div>

                    ${shops.length === 0
                ? `<div class="panel-card" style="text-align:center; padding:40px;"><p style="color:var(--ink-muted);">Shops will appear here shortly.</p></div>`
                : `
                        <div class="shops-grid">
                            ${shops
                    .map(
                        (s) => `
                                <article class="shop-card">
                                    <div>
                                        <div class="shop-banner">
                                            <img src="${esc(s.banner)}" onerror="this.src=JEWELRY_FALLBACK_SVG" alt="${esc(s.name)}">
                                            <div class="shop-banner-scrim"></div>
                                            <span class="shop-category-tag">${esc(s.categoryName || 'Atelier')}</span>
                                            <span class="shop-rating-tag">${Number(s.rating || 5).toFixed(1)} &#9733; &bull; ${esc(s.origin)}</span>
                                        </div>
                                        <div class="shop-body">
                                            <h3 class="shop-name">${esc(s.name)}</h3>
                                            <p class="shop-desc">${esc(s.description)}</p>
                                            <div class="shop-tags">
                                                ${(s.specialties || []).map((tag) => `<span class="shop-tag">${esc(tag)}</span>`).join('')}
                                                <span class="shop-tag" style="color:var(--gold-deep); border-color:var(--border-gold);">${esc(s.status)} &bull; ${s.productCount || 0} Piece${s.productCount === 1 ? '' : 's'}</span>
                                            </div>
                                            <button type="button" class="btn-gold" style="width:100%;" onclick="AppRouter.go('categories', { category: 'All', shopSlug: '${esc(s.slug)}' })">
                                                Explore ${esc(s.name)} Collection &rarr;
                                            </button>
                                        </div>
                                    </div>
                                </article>
                            `
                    )
                    .join('')}
                        </div>
                    `
            }
                </div>
            </div>
            ${renderSiteFooter()}
        `;
    }
    window.renderHomeMarketplaceSection = renderHomeMarketplaceSection;

    /* ================= BOOTSTRAP ================= */
    document.addEventListener('click', (event) => {
        if (event.target === document.getElementById('modal-root')) closeModal();
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') closeModal();
    });

    window.addEventListener('DOMContentLoaded', async () => {
        if (window.initStageEngine) window.initStageEngine();
        await restoreSession();
        await Promise.all([
            loadCategoriesAndMetals(),
            loadShops(),
            loadProducts(),
            loadBuyerCart()
        ]).catch(() => { });
        syncHeaderState();
        renderHomeMarketplaceSection();
    });
})();
