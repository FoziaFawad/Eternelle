function initializeDatabase() {
    if (!StorageAdapter.has(STORAGE_KEYS.USERS)) {
        StorageAdapter.set(STORAGE_KEYS.USERS, [
            { id: 'u1', name: 'Admin Sovereign', email: 'admin@eternelle.com', role: ROLES.ADMIN, status: 'ACTIVE' },
            { id: 'u2', name: 'Fawad Ali', email: 'fawad@gems.com', role: ROLES.VENDOR, status: 'ACTIVE', shopId: 's1', shopSlug: 'fawad-gems' },
            { id: 'u3', name: 'Aurelia Collector', email: 'buyer@eternelle.com', role: ROLES.BUYER, status: 'ACTIVE' },
            { id: 'u4', name: 'Elena Rostova', email: 'elena@lumina.com', role: ROLES.VENDOR, status: 'ACTIVE', shopId: 's2', shopSlug: 'lumina-haute' }
        ]);
    }

    if (!StorageAdapter.has(STORAGE_KEYS.SHOPS)) {
        StorageAdapter.set(STORAGE_KEYS.SHOPS, [
            {
                id: 's1',
                name: 'Fawad Gems',
                slug: 'fawad-gems',
                description: 'Flagship curator of certified Swat Emeralds, Kashmir Sapphires, and bespoke 18k gold & Silver 925 heirlooms.',
                vendorId: 'u2',
                status: SHOP_STATUS.VERIFIED,
                rating: 4.9,
                sales: 1240,
                origin: 'Karachi & Geneva'
            },
            {
                id: 's2',
                name: 'Lumina Haute Joaillerie',
                slug: 'lumina-haute',
                description: 'Contemporary architectural diamond creations and platinum solitaire settings.',
                vendorId: 'u4',
                status: SHOP_STATUS.VERIFIED,
                rating: 4.8,
                sales: 850,
                origin: 'Paris'
            }
        ]);
    }

    if (!StorageAdapter.has(STORAGE_KEYS.PRODUCTS)) {
        StorageAdapter.set(STORAGE_KEYS.PRODUCTS, [
            {
                id: 'p1',
                title: 'The Royal Kashmir Sapphire Ring',
                shopId: 's1',
                shopSlug: 'fawad-gems',
                shopName: 'Fawad Gems',
                price: 14500,
                category: 'Rings',
                metal: '18K White Gold',
                carat: '3.5 ct',
                image: 'https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=900&q=85',
                description: 'Unheated 3.5 carat cushion-cut Kashmir sapphire flanked by tapered baguette diamonds with GIA certification.',
                stock: 3,
                featured: true,
                status: PRODUCT_STATUS.APPROVED
            },
            {
                id: 'p2',
                title: 'Swat Emerald Cascade Necklace',
                shopId: 's1',
                shopSlug: 'fawad-gems',
                shopName: 'Fawad Gems',
                price: 28000,
                category: 'Necklaces',
                metal: '18K Yellow Gold',
                carat: '5.2 ct',
                image: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=900&q=85',
                description: 'Vivid green step-cut Swat Valley emeralds suspended in handcrafted 18k yellow gold settings.',
                stock: 2,
                featured: true,
                status: PRODUCT_STATUS.APPROVED
            },
            {
                id: 'p3',
                title: 'Solitaire Imperial Diamond Ring',
                shopId: 's2',
                shopSlug: 'lumina-haute',
                shopName: 'Lumina Haute Joaillerie',
                price: 9800,
                category: 'Rings',
                metal: 'Platinum',
                carat: '2.0 ct',
                image: 'https://images.unsplash.com/photo-1603561591411-07134e71a2a9?auto=format&fit=crop&w=900&q=85',
                description: 'VVS1 clarity round brilliant cut diamond set on a knife-edge platinum band.',
                stock: 5,
                featured: true,
                status: PRODUCT_STATUS.APPROVED
            },
            {
                id: 'p4',
                title: 'Badakhshan Lapis & Silver 925 Cuff',
                shopId: 's1',
                shopSlug: 'fawad-gems',
                shopName: 'Fawad Gems',
                price: 1850,
                category: 'Bracelets',
                metal: 'Silver 925',
                carat: '14.0 ct',
                image: 'https://images.unsplash.com/photo-1573408301185-9146fe634ad0?auto=format&fit=crop&w=900&q=85',
                description: 'Ethically sourced deep ultramarine Badakhshan lapis lazuli inlaid in hand-forged Sterling Silver 925.',
                stock: 6,
                featured: false,
                status: PRODUCT_STATUS.APPROVED
            },
            {
                id: 'p5',
                title: 'Imperial Tennis Bracelet',
                shopId: 's2',
                shopSlug: 'lumina-haute',
                shopName: 'Lumina Haute Joaillerie',
                price: 11500,
                category: 'Bracelets',
                metal: '18K White Gold',
                carat: '6.0 ct',
                image: 'https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=900&q=85',
                description: 'Continuous line of matched round brilliant diamonds with dual-safety box clasp.',
                stock: 3,
                featured: false,
                status: PRODUCT_STATUS.APPROVED
            }
        ]);
    }

    if (!StorageAdapter.has(STORAGE_KEYS.ORDERS)) {
        StorageAdapter.set(STORAGE_KEYS.ORDERS, [
            {
                id: 'ORD-9821',
                buyerId: 'u3',
                buyerName: 'Aurelia Collector',
                total: 14500,
                commissionTotal: 1232.5,
                status: ORDER_STATUS.PROCESSING,
                date: '2026-11-18',
                shippingAddress: 'Clifton Block 4, Karachi'
            }
        ]);
    }

    if (!StorageAdapter.has(STORAGE_KEYS.SUB_ORDERS)) {
        StorageAdapter.set(STORAGE_KEYS.SUB_ORDERS, [
            {
                id: 'SUB-4401',
                parentOrderId: 'ORD-9821',
                shopId: 's1',
                shopName: 'Fawad Gems',
                buyerName: 'Aurelia Collector',
                grossAmount: 14500,
                commissionFee: 1232.5,
                netPayout: 13267.5,
                status: ORDER_STATUS.PROCESSING,
                date: '2026-11-18',
                items: [{ productId: 'p1', title: 'The Royal Kashmir Sapphire Ring', qty: 1, price: 14500 }]
            }
        ]);
    }

    if (!StorageAdapter.has(STORAGE_KEYS.FEES)) {
        StorageAdapter.set(STORAGE_KEYS.FEES, { commissionRate: 8.5, listingFee: 15.0 });
    }

    if (!StorageAdapter.has(STORAGE_KEYS.AUDIT_LOGS)) {
        StorageAdapter.set(STORAGE_KEYS.AUDIT_LOGS, [
            {
                id: 'LOG-1001',
                timestamp: '2026-11-18 14:20',
                actor: 'Admin Sovereign',
                action: 'SHOP_VERIFIED',
                target: 'Fawad Gems (s1)',
                details: 'KYC & gemological hallmark credentials verified.'
            }
        ]);
    }

    if (!StorageAdapter.has(STORAGE_KEYS.CART)) {
        StorageAdapter.set(STORAGE_KEYS.CART, []);
    }

    if (!StorageAdapter.has(STORAGE_KEYS.SESSION)) {
        StorageAdapter.set(STORAGE_KEYS.SESSION, { isLoggedIn: false, user: null });
    }
}

initializeDatabase();
