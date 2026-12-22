# API Documentation — MosaicMarket AI (`/api/v1`)

Interactive OpenAPI/Swagger documentation is served live at **`http://localhost:5000/api/docs`**.

## Core Endpoint Groups
- **`/auth`**: `POST /register`, `POST /login`, `POST /refresh`, `POST /logout`, `GET /me`, `PUT /profile`, `GET|POST|DELETE /addresses`, `GET /demo-accounts`
- **`/categories`, `/stores`, `/products`, `/homepage`, `/wishlist`**: Public catalog discovery, PIN availability check (`GET /products/:id/pincode/:pincode`), verified reviews, product Q&A, price alerts.
- **`/cart`, `/coupons`, `/checkout`, `/payments/verify`, `/payments/webhook`, `/orders`, `/returns`**: Seller-grouped hydrated cart, atomic multi-vendor checkout, signature-verified & idempotent payment verification, cancellation with stock restoration, returns.
- **`/seller/*`** (RBAC: `seller`): `/dashboard`, `/products`, `/inventory`, `/orders`, `/orders/:subOrderId/status`, `/finance`, `/promotions`, `/returns`.
- **`/delivery/*`** (RBAC: `delivery_partner`): `/dashboard`, `/availability`, `/tasks/:id/accept`, `/pickup`, `/location`, `/complete` (OTP-verified), `/fail`.
- **`/admin/*`** (RBAC: admin roles): `/dashboard`, `/users`, `/sellers`, `/delivery-partners`, `/products`, `/orders`, `/returns`, `/settlements`, `/settings`, `/audit-logs`, `/support`.
- **`/ai/*`**: `/health`, `/search`, `/mission-plan`, `/assistant`, `/trust-lens/:productId`, `/compare`, `/optimize-cart`, `/compatibility`, `/gift-finder`, `/visual-search`, `/seller-listing`, `/forecast`, `/delivery-intelligence`.
- **`/community/rooms`, `/group-buys`, `/notifications`, `/support/tickets`**: Social commerce, group buying drops, real-time notifications, support desk.
