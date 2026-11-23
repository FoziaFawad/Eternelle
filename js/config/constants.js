const ROLES = Object.freeze({
    ADMIN: 'ADMIN',
    VENDOR: 'VENDOR',
    BUYER: 'BUYER'
});

const SHOP_STATUS = Object.freeze({
    VERIFIED: 'VERIFIED',
    PENDING_REVIEW: 'PENDING_REVIEW',
    SUSPENDED: 'SUSPENDED'
});

const PRODUCT_STATUS = Object.freeze({
    APPROVED: 'APPROVED',
    FLAGGED: 'FLAGGED',
    DELISTED: 'DELISTED'
});

const ORDER_STATUS = Object.freeze({
    PROCESSING: 'Processing',
    SHIPPED: 'Shipped',
    DELIVERED: 'Delivered',
    DISPUTED: 'Disputed',
    CANCELLED: 'Cancelled'
});

const STORAGE_KEYS = Object.freeze({
    USERS: 'eternelle_v2_users',
    SHOPS: 'eternelle_v2_shops',
    PRODUCTS: 'eternelle_v2_products',
    ORDERS: 'eternelle_v2_orders',
    SUB_ORDERS: 'eternelle_v2_sub_orders',
    AUDIT_LOGS: 'eternelle_v2_audit_logs',
    FEES: 'eternelle_v2_fees',
    CART: 'eternelle_v2_cart',
    SESSION: 'eternelle_v2_session'
});
