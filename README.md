# SahooMart AI

### Next-Generation AI-Powered Multi-Vendor E-Commerce Ecosystem

> **Tagline:** Shop for outcomes, not just products.

SahooMart AI is a full-stack multi-vendor marketplace platform combining four distinct role-based portals (**Customer**, **Seller**, **Delivery Partner**, **Admin**), real MongoDB data operations, multi-vendor order splitting & commission ledgers, Socket.IO real-time updates, and **10+ functional AI-powered shopping & business modules** backed by a Python 3.10 FastAPI microservice with deterministic local fallback.

---

## ✨ Key Features & Differentiators

### Signature Innovations (Beyond Traditional E-Commerce)

1. **AI Mission Shopping Studio** (`/ai-studio`): Describe an outcome (*"Hostel starter kit under ₹8,000"*, *"Gaming battlestation under ₹20,000"*, *"College farewell outfit"*). Includes a **Live Budget Equalizer Slider**, Economy / Balanced / Premium tier switching, individual product swaps, and 1-click **Add Complete Mission to Cart**.
2. **AI Trust Lens Review Intelligence**: Analyzes real verified customer reviews into **Quality / Value / Delivery / Performance** aspect scores, highlights positive & watch-out themes, and flags duplicate/unusual review bursts for human moderation.
3. **AI Smart Cart Optimizer**: Optimizes your live multi-vendor cart for *Lowest Price*, *Fastest Delivery*, *Best-Rated Sellers*, or *Balanced*, showing exact savings & delivery tradeoffs before you apply any swap.
4. **Eco-Cart Carbon & Local Impact Score**: Tracks estimated `CO₂e` footprint and local artisan share across every shipment in your cart and AI mission bundles.
5. **Community Shopping Rooms & Group Buying Drops** (`/community`): Create collaborative wishlists, vote on products with friends, chat live, and unlock group-buy prices once participant thresholds are reached.
6. **AI Gift Intelligence** (`/gift-finder`), **Visual Product Search**, **Voice Shopping Search** (Web Speech API), **AI Comparison & Compatibility Checker** (`/compare`), **Price Intelligence History Charts**, **Multilingual Seller Listing Assistant** (`EN`, `HI`, `OD`), **Inventory Demand Forecasting**, and **AI Delivery Dispatch Intelligence**.

### Four Independent Role-Based Experiences

- **Customer Storefront (`/`)**: Editorial Bento homepage, hybrid keyword/semantic search, visual & voice search, filters & sorting, product detail gallery, PIN code check, Trust Lens, price history, seller-split cart, coupons, checkout, printable invoice, OTP tracking, returns, wishlist, loyalty points, referrals, notifications, support tickets.
- **Seller Business Hub (`/seller/dashboard`)**: KPI dashboard, Recharts sales analytics, AI restock forecasting, product management, AI multilingual listing generator, inventory stock adjustments, suborder fulfillment workflow (`confirmed` → `packed` → `ready_for_pickup`), commission & settlement ledger.
- **Delivery Partner App (`/delivery/dashboard`)**: Mobile-first interface, Online/Offline duty toggle (location sharing paused off duty), job acceptance, pickup confirmation, **OTP-verified delivery completion**, failed-delivery reporting, earnings tracker.
- **Admin Control Center (`/admin/dashboard`)**: Executive GMV vs Platform Revenue charts, category performance bars, AI delivery dispatch recommendations, seller & delivery partner approval queues, platform orders, and full **Audit Trail**.

---

## 🏗️ Architecture & Structure

```text
mosaicmarket-ai/
├── apps/
│   ├── frontend/      # React 18 + Vite + TypeScript + Tailwind CSS + TanStack Query + Zustand + Recharts
│   ├── backend/       # Node.js + Express + TypeScript + Mongoose + Socket.IO + Zod + JWT + Swagger
│   └── ai-service/    # Python 3.10 + FastAPI + TF-IDF Semantic Search + Trust Lens NLP + Forecasting
├── packages/
│   └── shared/        # Shared TypeScript types, enums, constants, INR & discount utilities
├── docs/              # Architecture, API, Database & AI documentation
├── docker-compose.yml # Full-stack container orchestration
└── .env.example       # Complete environment template
```

---

## 🚀 Quick Start (Zero-Config Local Mode)

SahooMart AI auto-starts an embedded `MongoMemoryServer` and seeds rich multi-vendor demo data automatically when `MONGODB_URI` is left blank in development — so you can run the entire platform in seconds! For persistent production/cloud storage, simply paste your **MongoDB Atlas URI** into `.env`.

### 1. Install Dependencies

```bash
npm install
```

### 2. Run Backend + Frontend

```bash
npm run dev
```

- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:5000/api/v1
- **Swagger API Docs:** http://localhost:5000/api/docs
- **Health Check:** http://localhost:5000/api/v1/health

### 3. (Optional) Start Python 3.10 FastAPI AI Microservice

```bash
cd apps/ai-service
py -3.10 -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
py -3.10 -m uvicorn app.main:app --reload --port 8000
```

*Note: When the Python service is offline, the backend seamlessly runs the equivalent real catalogue-backed TF-IDF/statistical fallback and clearly reports its active engine mode (`fastapi-ml` vs `node-statistical-fallback`).*

---

## 🔐 Demo Accounts (Development Only)

| Role                        | Email                         | Password         | Portal                  |
| :-------------------------- | :---------------------------- | :--------------- | :---------------------- |
| **Customer**          | `customer@mosaicmarket.dev` | `Password123!` | `/`                   |
| **Seller (Approved)** | `seller@mosaicmarket.dev`   | `Password123!` | `/seller/dashboard`   |
| **Delivery Partner**  | `delivery@mosaicmarket.dev` | `Password123!` | `/delivery/dashboard` |
| **Super Admin**       | `admin@mosaicmarket.dev`    | `Password123!` | `/admin/dashboard`    |

Extra seeded pending accounts for testing Admin approvals:

- Pending Seller: `pending-seller@mosaicmarket.dev` / `Password123!`
- Pending Delivery Partner: `pending-delivery@mosaicmarket.dev` / `Password123!`

Active demo coupons: **`MOSAIC10`**, **`OUTCOME500`**, **`WELCOME200`**
Sample active order OTP: **`482910`** (`ORD-DEMO1001`)

---

## 🧪 Testing & Builds

```bash
# Build all TypeScript packages (shared, backend, frontend)
npm run build

# Run Backend API integration tests (Vitest + Supertest + real Mongoose)
npm run test:backend

# Run Frontend unit tests (Vitest + React Testing Library)
npm run test:frontend

# Run Python FastAPI AI service tests (requires venv dependencies installed)
npm run test:ai
```

---

## 🔑 External Credentials (Optional)

| Variable                                      | Purpose                         | Fallback when unset                                   |
| :-------------------------------------------- | :------------------------------ | :---------------------------------------------------- |
| `MONGODB_URI`                               | MongoDB Atlas connection string | Embedded `MongoMemoryServer` (dev only)             |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | Razorpay test/live payments     | Guarded dev payment simulator (blocked in production) |
| `RAZORPAY_WEBHOOK_SECRET`                   | Webhook HMAC verification       | Simulator check in dev                                |
| `SMTP_*`                                    | Transactional email alerts      | In-app real-time notifications                        |
| `OLLAMA_BASE_URL`                           | Optional local LLM endpoint     | Real DB retrieval + deterministic templates           |

---

## 📚 Documentation

- [Architecture Overview](docs/architecture.md)
- [API Documentation](docs/api-documentation.md)
- [Database Design](docs/database-design.md)
- [AI &amp; ML Documentation](docs/ai-documentation.md)
