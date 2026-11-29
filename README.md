# Éternelle Gems — Full-Stack Multi-Vendor Jewelry & Gemstone Marketplace

Powered by **Node.js + Express + MongoDB Atlas (Mongoose)** with production-grade authentication, **Email OTP Account Verification**, strict Buyer/Seller/Admin RBAC, dynamic database-driven catalogs, and **Nodemailer Email Order Confirmations** for both Buyers and Sellers.

## Architecture
- `server/config/` — Environment validation & MongoDB Atlas connection (`db.js`, `env.js`)
- `server/models/` — Mongoose schemas (`User`, `PendingRegistration`, `RefreshToken`, `Category`, `Shop`, `Product`, `Cart`, `Order`, `ShopOrder`, `Notification`, `PlatformSetting`, `AuditLog`)
- `server/middleware/` — JWT HttpOnly cookie authentication, RBAC role guards, NoSQL injection sanitization, rate limiting, strong validation
- `server/services/` — Token rotation (`tokenService.js`), Nodemailer SMTP Email service (`emailService.js`), audit logging (`auditService.js`)
- `server/routes/` — REST API endpoints for `auth`, `categories`, `shops`, `products`, `cart`, `orders`, `notifications`, and `admin`
- `js/api/client.js` — Fetch client with `credentials: 'include'` and automatic refresh-token retry
- `js/app/stage.js` — Three.js 3D solitaire ring, liquid gold WebGL shader, sparks, and scroll slides
- `js/app/marketplace.js` — 100% database-driven SPA for Buyers, Sellers, and Admins

## Getting Started
1. Ensure `.env` has your `MONGODB_URI`, JWT secrets, and SMTP email settings.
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

## Production Auth, Email Verification & Roles
- **Passwords**: `bcryptjs` (12 salt rounds), strong password policy (8+ chars, upper, lower, number, special char), account lockout after 5 failed attempts.
- **Email OTP Account Verification**:
  - When a new **Buyer** or **Seller** registers, a 6-digit verification code (10-minute expiration) is emailed via Nodemailer and stored securely in `PendingRegistration`.
  - The user account is **not created** until the 6-digit code is verified via `/api/auth/verify-email`.
  - Once verified, the account is created and the user signs in on the Sign In screen.
- **Sessions**: Short-lived JWT Access Token + Rotating SHA-256-hashed Refresh Token in `HttpOnly` cookies, with server-side revocation (`logout` & `logout-all`).
- **Buyer (`BUYER`)**: Shops from all verified ateliers, persistent cart, checkout, personal order confirmation emails, and order tracking.
- **Seller (`SELLER`)**: Launches their shop via the Shop Creation Form, manages products/inventory/orders, and receives detailed new-order alert emails for every order placed on their shop.
- **Admin (`ADMIN`)**: Full CRUD management for shops, products across all shops, categories, user management (create admins/users, promote/demote, ban/unban, delete), orders, platform fees, and audit logs.

## Nodemailer SMTP Email Configuration
Configure your SMTP provider (e.g., Gmail App Password, Brevo, Resend SMTP, Mailgun, Outlook, Zoho) in `.env` (and in Vercel Environment Variables for production):

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-16-char-gmail-app-password
EMAIL_FROM=your-email@gmail.com
EMAIL_FROM_NAME=Éternelle Gems
```

- In **local development**, if `SMTP_USER` / `SMTP_PASS` are left blank, the service automatically falls back to a temporary **Nodemailer Ethereal Preview Inbox** and provides preview links so you can test OTP verification and Buyer/Seller order emails immediately.
- In **production**, set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, and `EMAIL_FROM_NAME` for live inbox delivery.

## Seeded Accounts (after `npm run seed`)
- **Buyer:** `buyer@eternelle.com` / `Buyer@Eternelle1`
- **Seller (Fawad Gems):** `fawad@gems.com` / `Seller@Eternelle1`
- **Admin:** `admin@eternelle.com` / `Admin@Eternelle1`
