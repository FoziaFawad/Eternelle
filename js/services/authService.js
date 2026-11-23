class AuthService {
    static getCurrentSession() {
        return StorageAdapter.get(STORAGE_KEYS.SESSION, { isLoggedIn: false, user: null });
    }

    static login(email) {
        const user = UserRepository.getByEmail(email);
        if (!user) {
            return { success: false, message: 'Account not found. Use one of the demo emails below.' };
        }
        if (user.status === 'SUSPENDED') {
            return { success: false, message: 'This account has been suspended by Sovereign Governance.' };
        }
        StorageAdapter.set(STORAGE_KEYS.SESSION, { isLoggedIn: true, user });
        return { success: true, user };
    }

    static register({ name, email, role, shopName, shopOrigin, shopDescription }) {
        if (UserRepository.getByEmail(email)) {
            return { success: false, message: 'An account with this email already exists.' };
        }

        const normalizedRole = role.toUpperCase();
        const userId = 'u_' + Date.now();
        let shopId = null;
        let shopSlug = null;

        if (normalizedRole === ROLES.VENDOR) {
            if (!shopName || !shopName.trim()) {
                return { success: false, message: 'Atelier / Shop name is required for vendor registration.' };
            }
            shopId = 's_' + Date.now();
            shopSlug = shopName.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-');

            ShopRepository.save({
                id: shopId,
                name: shopName.trim(),
                slug: shopSlug,
                description: shopDescription?.trim() || 'Independent fine jewelry atelier undergoing KYC verification.',
                vendorId: userId,
                status: SHOP_STATUS.PENDING_REVIEW,
                rating: 5.0,
                sales: 0,
                origin: shopOrigin?.trim() || 'Karachi'
            });

            AuditRepository.record(
                name.trim(),
                'VENDOR_APPLIED',
                `${shopName.trim()} (${shopId})`,
                'New vendor shop submitted for Admin KYC verification.'
            );
        }

        const newUser = UserRepository.save({
            id: userId,
            name: name.trim(),
            email: email.trim(),
            role: normalizedRole,
            status: 'ACTIVE',
            shopId,
            shopSlug
        });

        StorageAdapter.set(STORAGE_KEYS.SESSION, { isLoggedIn: true, user: newUser });
        return { success: true, user: newUser };
    }

    static logout() {
        StorageAdapter.set(STORAGE_KEYS.SESSION, { isLoggedIn: false, user: null });
        showToast('Signed out securely.');
        Router.navigate('home');
    }
}
