(function () {
    let refreshPromise = null;

    function resolveApiBase() {
        const host = window.location.hostname || 'localhost';
        const isLocal = host === 'localhost' || host === '127.0.0.1' || window.location.protocol === 'file:';
        if (isLocal && window.location.port !== '8080') {
            const targetHost = host === '127.0.0.1' ? '127.0.0.1' : 'localhost';
            return `http://${targetHost}:8080`;
        }
        return '';
    }

    const API_BASE = resolveApiBase();

    async function refreshAccessToken() {
        if (!refreshPromise) {
            refreshPromise = fetch(API_BASE + '/api/auth/refresh', {
                method: 'POST',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json' }
            })
                .then(async (res) => {
                    if (!res.ok) return null;
                    return res.json();
                })
                .catch(() => null)
                .finally(() => {
                    refreshPromise = null;
                });
        }
        return refreshPromise;
    }

    async function request(path, options = {}, retry = true) {
        const { method = 'GET', body, params } = options;
        let url = API_BASE + path;
        if (params) {
            const search = new URLSearchParams();
            for (const [k, v] of Object.entries(params)) {
                if (v !== undefined && v !== null && String(v).trim() !== '') {
                    search.set(k, String(v));
                }
            }
            const qs = search.toString();
            if (qs) url += (url.includes('?') ? '&' : '?') + qs;
        }

        const fetchOpts = {
            method,
            credentials: 'include',
            headers: {}
        };

        if (body !== undefined) {
            fetchOpts.headers['Content-Type'] = 'application/json';
            fetchOpts.body = JSON.stringify(body);
        }

        const response = await fetch(url, fetchOpts);
        const data = await response.json().catch(() => ({}));

        if (
            response.status === 401 &&
            retry &&
            !path.startsWith('/api/auth/login') &&
            !path.startsWith('/api/auth/register') &&
            !path.startsWith('/api/auth/refresh') &&
            data?.details?.code === 'TOKEN_EXPIRED'
        ) {
            const refreshed = await refreshAccessToken();
            if (refreshed) {
                return request(path, options, false);
            }
        }

        if (!response.ok) {
            const err = new Error(data.error || `Request failed (${response.status})`);
            err.status = response.status;
            err.details = data.details || null;
            throw err;
        }

        return data;
    }

    window.ApiClient = {
        auth: {
            me: () => request('/api/auth/me'),
            refresh: () => request('/api/auth/refresh', { method: 'POST' }, false),
            register: (payload) => request('/api/auth/register', { method: 'POST', body: payload }),
            login: (payload) => request('/api/auth/login', { method: 'POST', body: payload }),
            logout: () => request('/api/auth/logout', { method: 'POST' }),
            logoutAll: () => request('/api/auth/logout-all', { method: 'POST' }),
            updateProfile: (payload) => request('/api/auth/profile', { method: 'PATCH', body: payload }),
            changePassword: (payload) => request('/api/auth/change-password', { method: 'POST', body: payload })
        },
        categories: {
            list: (params) => request('/api/categories', { params }),
            create: (payload) => request('/api/categories', { method: 'POST', body: payload }),
            update: (id, payload) => request(`/api/categories/${id}`, { method: 'PATCH', body: payload }),
            remove: (id) => request(`/api/categories/${id}`, { method: 'DELETE' })
        },
        shops: {
            list: (params) => request('/api/shops', { params }),
            getBySlug: (slug) => request(`/api/shops/${encodeURIComponent(slug)}`),
            me: () => request('/api/shops/me'),
            create: (payload) => request('/api/shops', { method: 'POST', body: payload }),
            updateMe: (payload) => request('/api/shops/me', { method: 'PATCH', body: payload }),
            setStatus: (id, status) => request(`/api/shops/${id}/status`, { method: 'PATCH', body: { status } })
        },
        products: {
            list: (params) => request('/api/products', { params }),
            mine: () => request('/api/products/mine'),
            get: (id) => request(`/api/products/${encodeURIComponent(id)}`),
            create: (payload) => request('/api/products', { method: 'POST', body: payload }),
            update: (id, payload) => request(`/api/products/${id}`, { method: 'PATCH', body: payload }),
            remove: (id) => request(`/api/products/${id}`, { method: 'DELETE' })
        },
        cart: {
            get: () => request('/api/cart'),
            addItem: (productId, qty = 1) =>
                request('/api/cart/items', { method: 'POST', body: { productId, qty } }),
            setQty: (productId, qty) =>
                request(`/api/cart/items/${productId}`, { method: 'PATCH', body: { qty } }),
            clear: () => request('/api/cart', { method: 'DELETE' })
        },
        orders: {
            place: (payload) => request('/api/orders', { method: 'POST', body: payload }),
            myOrders: () => request('/api/orders/my'),
            shopOrders: () => request('/api/orders/shop'),
            updateShopOrderStatus: (subOrderId, status) =>
                request(`/api/orders/shop/${subOrderId}/status`, { method: 'PATCH', body: { status } }),
            resendWhatsApp: (subOrderId) =>
                request(`/api/orders/shop/${subOrderId}/resend-whatsapp`, { method: 'POST' })
        },
        notifications: {
            list: () => request('/api/notifications'),
            markRead: (id) => request(`/api/notifications/${id}/read`, { method: 'PATCH' }),
            markAllRead: () => request('/api/notifications/read-all', { method: 'PATCH' }),
            testWhatsApp: () => request('/api/notifications/test-whatsapp', { method: 'POST' })
        },
        admin: {
            overview: () => request('/api/admin/overview'),
            users: () => request('/api/admin/users'),
            setUserStatus: (id, status) =>
                request(`/api/admin/users/${id}/status`, { method: 'PATCH', body: { status } }),
            orders: () => request('/api/admin/orders'),
            updateSettings: (payload) => request('/api/admin/settings', { method: 'PATCH', body: payload })
        }
    };
})();
