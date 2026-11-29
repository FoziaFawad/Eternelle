# Éternelle Gems — Full-Stack Multi-Vendor Jewelry & Gemstone Marketplace

Powered by **Node.js + Express + MongoDB Atlas (Mongoose)** with production-grade authentication, strict Buyer/Seller RBAC, dynamic database-driven catalogs, and **WhatsApp Order Notifications** for sellers.

## Architecture
- `server/config/` — Environment validation & MongoDB Atlas connection (`db.js`, `env.js`)
- `server/models/` — Mongoose schemas (`User`, `RefreshToken`, `Category`, `Shop`, `Product`, `Cart`, `Order`, `ShopOrder`, `Notification`, `PlatformSetting`, `AuditLog`)
- `server/middleware/` — JWT HttpOnly cookie authentication, RBAC role guards, NoSQL injection sanitization, rate limiting, strong validation
- `server/services/` — Token rotation (`tokenService.js`), multi-provider WhatsApp Order Alert engine (`whatsappService.js`), audit logging (`auditService.js`)
- `server/routes/` — REST API endpoints for `auth`, `categories`, `shops`, `products`, `cart`, `orders`, `notifications`, and `admin`
- `js/api/client.js` — Fetch client with `credentials: 'include'` and automatic refresh-token retry
- `js/app/stage.js` — Three.js 3D solitaire ring, liquid gold WebGL shader, sparks, and scroll slides
- `js/app/marketplace.js` — 100% MongoDB-driven SPA for Buyers, Sellers, and Admins

## Getting Started
1. Ensure `.env` has your `MONGODB_URI` (already configured).
2. Install dependencies:
   ```bash
   npm install
   ```
3. Seed initial categories, shops, products, and sample accounts into MongoDB Atlas:
   ```bash
   npm run seed
   ```
4. Start the server:
   ```bash
   npm start
   ```
5. Open [http://localhost:8080](http://localhost:8080).

## Production Auth & Roles
- **Passwords**: `bcryptjs` (12 salt rounds), strong password policy (8+ chars, upper, lower, number, special char), account lockout after 5 failed attempts.
- **Sessions**: Short-lived JWT Access Token + Rotating SHA-256-hashed Refresh Token in `HttpOnly`, `SameSite=Lax` cookies, with server-side revocation (`logout` & `logout-all`).
- **Buyer (`BUYER`)**: Shops from all verified ateliers, persistent MongoDB bag, escrow checkout, order tracking.
- **Seller (`SELLER`)**: Adds WhatsApp number during registration, launches their shop via the Shop Creation Form, manages products/inventory/orders, and receives WhatsApp notifications whenever an order is placed on their shop.
- **Admin (`ADMIN`)**: Manages shops, categories, users, orders, platform fees, and audit logs.

## WhatsApp Order Notifications
Every order placed on a seller's shop automatically builds a formatted WhatsApp alert containing full order & buyer details and dispatches it to the seller's registered WhatsApp number:
- **Zero-setup Direct Link + MongoDB Log mode** works out of the box (`wa.me` link + full seller dashboard WhatsApp log).
- For **100% hands-free automated WhatsApp delivery**, configure any one provider in `.env` (see `.env.example`):
  - **Meta WhatsApp Cloud API** (`WHATSAPP_CLOUD_ACCESS_TOKEN`, `WHATSAPP_CLOUD_PHONE_NUMBER_ID`)
  - **Twilio WhatsApp API** (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM`)
  - **UltraMsg API** (`ULTRAMSG_INSTANCE_ID`, `ULTRAMSG_TOKEN`)
  - **Custom Webhook** (`WHATSAPP_WEBHOOK_URL`, `WHATSAPP_WEBHOOK_SECRET`)

## Seeded Accounts (after `npm run seed`)
- **Buyer:** `buyer@eternelle.com` / `Buyer@Eternelle1`
- **Seller (Fawad Gems):** `fawad@gems.com` / `Seller@Eternelle1`
- **Admin:** `admin@eternelle.com` / `Admin@Eternelle1`
