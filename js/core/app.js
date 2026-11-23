class AppController {
    static render() {
        const app = document.getElementById('app');
        if (!app) return;

        const route = Router.currentRoute;
        let html = '';

        switch (route) {
            case 'login':
                html = LoginView.render();
                break;
            case 'register':
                html = RegisterView.render();
                break;
            case 'catalog':
                html = CatalogView.render();
                break;
            case 'jewelry-detail':
                html = ProductDetailView.render(Router.routeParams.id);
                break;
            case 'shops':
                html = ShopsDirectoryView.render();
                break;
            case 'shop-detail':
                html = ShopStorefrontView.render(Router.routeParams.slug);
                break;
            case 'cart':
                html = CartView.render();
                break;
            case 'checkout':
                html = CheckoutView.render();
                break;
            case 'buyer-dashboard':
                html = BuyerDashboardView.render();
                break;
            case 'vendor-overview':
                html = VendorOverviewView.render();
                break;
            case 'vendor-products':
                html = VendorProductsView.render();
                break;
            case 'vendor-orders':
                html = VendorOrdersView.render();
                break;
            case 'vendor-settings':
                html = VendorSettingsView.render();
                break;
            case 'admin-overview':
                html = AdminOverviewView.render();
                break;
            case 'admin-vendors':
                html = AdminVendorsView.render();
                break;
            case 'admin-products':
                html = AdminProductsView.render();
                break;
            case 'admin-users':
                html = AdminUsersView.render();
                break;
            case 'admin-orders':
                html = AdminOrdersView.render();
                break;
            case 'admin-finance':
                html = AdminFinanceView.render();
                break;
            default:
                html = HomeView.render();
        }

        app.innerHTML = html;
    }
}

function toggleUserDropdown(event) {
    event.stopPropagation();
    const menu = document.getElementById('user-dropdown-menu');
    if (menu) menu.classList.toggle('hidden');
}

function toggleMobileMenu() {
    const drawer = document.getElementById('mobile-nav-drawer');
    if (drawer) drawer.classList.toggle('hidden');
}

document.addEventListener('click', (event) => {
    const wrapper = document.getElementById('user-menu-wrapper');
    const menu = document.getElementById('user-dropdown-menu');
    if (wrapper && menu && !wrapper.contains(event.target)) {
        menu.classList.add('hidden');
    }

    const modalRoot = document.getElementById('modal-root');
    if (modalRoot && event.target === modalRoot) {
        ModalService.close();
    }
});

document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
        ModalService.close();
        const menu = document.getElementById('user-dropdown-menu');
        if (menu) menu.classList.add('hidden');
    }
});

window.addEventListener('DOMContentLoaded', () => {
    AppController.render();
});
