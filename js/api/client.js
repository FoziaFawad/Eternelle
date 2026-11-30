(function () {
    let refreshPromise = null;
    let inMemoryAccessToken = null;

    function resolveApiBase() {
        if (typeof window.__ETERNELLE_API_BASE__ === 'string' && window.__ETERNELLE_API_BASE__.trim()) {
            return window.__ETERNELLE_API_BASE__.trim().replace(/\/+$/, '');
        }
        const meta = document.querySelector('meta[name="api-base"]');
        if (meta && meta.content && meta.content.trim()) {
            return meta.content.trim().replace(/\/+$/, '');
        }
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
                    if (!res.ok) {
                        inMemoryAccessToken = null;
                        return null;
                    }
                    const data = await res.json().catch(() => null);
                    if (data && data.accessToken) inMemoryAccessToken = data.accessToken;
                    return data;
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

        if (inMemoryAccessToken) {
            fetchOpts.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
        }

        if (body !== undefined) {
            if (typeof FormData !== 'undefined' && body instanceof FormData) {
                fetchOpts.body = body;
            } else {
                fetchOpts.headers['Content-Type'] = 'application/json';
                fetchOpts.body = JSON.stringify(body);
            }
        }

        const response = await fetch(url, fetchOpts);
        const contentType = response.headers.get('content-type') || '';
        const isJson = contentType.includes('application/json');
        const data = isJson ? await response.json().catch(() => ({})) : {};

        if (data && data.accessToken) {
            inMemoryAccessToken = data.accessToken;
        }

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
            let message = data.error;
            if (!message) {
                if (!isJson && (response.status === 404 || response.status === 405)) {
                    message = `Service temporarily unavailable (HTTP ${response.status}). Please refresh and try again.`;
                } else {
                    message = `Request failed (HTTP ${response.status})`;
                }
            }
            const err = new Error(message);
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
            verifyEmail: (payload) => request('/api/auth/verify-email', { method: 'POST', body: payload }),
            resendVerification: (payload) => request('/api/auth/resend-verification', { method: 'POST', body: payload }),
            login: (payload) => request('/api/auth/login', { method: 'POST', body: payload }),
            logout: async () => {
                try {
                    return await request('/api/auth/logout', { method: 'POST' });
                } finally {
                    inMemoryAccessToken = null;
                }
            },
            logoutAll: async () => {
                try {
                    return await request('/api/auth/logout-all', { method: 'POST' });
                } finally {
                    inMemoryAccessToken = null;
                }
            },
            updateProfile: (payload) => request('/api/auth/profile', { method: 'PATCH', body: payload }),
            changePassword: (payload) => request('/api/auth/change-password', { method: 'POST', body: payload })
        },
        categories: {
            list: (params) => request('/api/categories', { params }),
            create: (payload) => request('/api/categories', { method: 'POST', body: payload }),
            update: (id, payload) => request(`/api/categories/${id}`, { method: 'PATCH', body: payload }),
            remove: (id, reassignTo) =>
                request(`/api/categories/${id}`, { method: 'DELETE', params: reassignTo ? { reassignTo } : undefined })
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
            resendSellerEmail: (subOrderId) =>
                request(`/api/orders/shop/${subOrderId}/resend-email`, { method: 'POST' }),
            resendBuyerEmail: (orderId) =>
                request(`/api/orders/my/${orderId}/resend-email`, { method: 'POST' })
        },
        notifications: {
            list: () => request('/api/notifications'),
            markRead: (id) => request(`/api/notifications/${id}/read`, { method: 'PATCH' }),
            markAllRead: () => request('/api/notifications/read-all', { method: 'PATCH' }),
            testEmail: () => request('/api/notifications/test-email', { method: 'POST' })
        },
        admin: {
            overview: () => request('/api/admin/overview'),
            updateShop: (id, payload) => request(`/api/admin/shops/${id}`, { method: 'PATCH', body: payload }),
            deleteShop: (id) => request(`/api/admin/shops/${id}`, { method: 'DELETE' }),
            users: () => request('/api/admin/users'),
            createUser: (payload) => request('/api/admin/users', { method: 'POST', body: payload }),
            updateUser: (id, payload) => request(`/api/admin/users/${id}`, { method: 'PATCH', body: payload }),
            setUserRole: (id, role) => request(`/api/admin/users/${id}/role`, { method: 'PATCH', body: { role } }),
            setUserStatus: (id, status, banReason = '') =>
                request(`/api/admin/users/${id}/status`, { method: 'PATCH', body: { status, banReason } }),
            deleteUser: (id) => request(`/api/admin/users/${id}`, { method: 'DELETE' }),
            orders: () => request('/api/admin/orders'),
            updateSettings: (payload) => request('/api/admin/settings', { method: 'PATCH', body: payload })
        },
        uploads: {
            status: () => request('/api/uploads/status'),
            image: (file, folder = 'products') => {
                const fd = new FormData();
                fd.append('file', file);
                fd.append('folder', folder);
                return request('/api/uploads/image', { method: 'POST', body: fd });
            }
        }
    };
})();
