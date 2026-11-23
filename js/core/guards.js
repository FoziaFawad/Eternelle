class RouteGuard {
    static check(route) {
        const session = AuthService.getCurrentSession();

        if (route.startsWith('admin-')) {
            if (!session.isLoggedIn || session.user.role !== ROLES.ADMIN) {
                showToast('Access Denied: Sovereign Admin credentials required.', 'error');
                return 'login';
            }
        }

        if (route.startsWith('vendor-')) {
            if (!session.isLoggedIn || session.user.role !== ROLES.VENDOR) {
                showToast('Access Denied: Vendor Atelier credentials required.', 'error');
                return 'login';
            }
        }

        return route;
    }
}
