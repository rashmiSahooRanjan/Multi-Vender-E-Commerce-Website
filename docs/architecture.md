# Architecture Overview — MosaicMarket AI

MosaicMarket AI is built as a **modular monolith backend** paired with a **React/Vite SPA frontend** and a **decoupled Python 3.10 FastAPI AI microservice**, sharing types and domain constants via `@mosaicmarket/shared`.

## Request Flow
1. **Frontend (React + TanStack Query + Zustand)** calls versioned REST APIs (`/api/v1/*`) and connects to **Socket.IO** for real-time notifications, delivery location updates, and community room messages.
2. **Backend (Express + TypeScript)** enforces Helmet headers, CORS, rate limiting, Zod validation, JWT access/refresh-token rotation (HTTP-only cookies + Bearer header), and strict backend **RBAC** (`customer`, `seller`, `delivery_partner`, and admin roles).
3. **Database (MongoDB / Mongoose)** stores multi-vendor catalog items, seller profiles, parent orders, separate seller suborders, inventory logs, payment records, settlements, reviews, community rooms, and audit logs.
4. **AI Service Adapter** tries `http://localhost:8000` (Python 3.10 FastAPI) with a short timeout and falls back cleanly to real catalogue-backed TF-IDF/statistical algorithms in Node.js — never returning fabricated data.
5. **Payment & Shipping Adapters** isolate external integrations (`Razorpay` test mode vs guarded dev simulator that is hard-disabled when `NODE_ENV=production`).
