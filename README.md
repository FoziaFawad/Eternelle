# Éternelle Gems — Multi-Vendor Jewelry & Gemstone Marketplace

## Folder Structure
- `index.html`: Main SPA entry shell
- `css/`: Modular design tokens (`tokens.css`), layout (`layout.css`), component styles (`components.css`), and animations (`animations.css`)
- `js/config/`: Role, order, KYC, and storage constants
- `js/data/`: LocalStorage adapter, initial seed data, and domain repositories (`UserRepository`, `ShopRepository`, `ProductRepository`, `OrderRepository`, `AuditRepository`)
- `js/services/`: Business logic (`AuthService`, `CartService`, `CheckoutService` split-order engine, `VendorService`, `AdminService`, `FilterService`)
- `js/ui/`: Toast notifications, modal manager, and reusable UI components (`navbar.js`, `footer.js`, `productCard.js`, `shopCard.js`)
- `js/views/`: Role-segregated views for `auth/`, `buyer/`, `vendor/`, and `admin/`
- `js/core/`: RBAC `RouteGuard`, SPA `Router`, and `AppController`

## Demo Credentials
- **Buyer:** `buyer@eternelle.com`
- **Vendor (Fawad Gems):** `fawad@gems.com`
- **Admin Governance:** `admin@eternelle.com`
