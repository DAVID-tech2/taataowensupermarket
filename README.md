# Taata Owen Supermarket — Full-Stack E-Commerce Platform (PWA)

Standalone, mobile-first Progressive Web App e-commerce platform for **Taata Owen Supermarket** (Kampala / Mukono, Uganda), built with a modern **Jumia Uganda** marketplace aesthetic.

> **Catalog Included:** **307 real Ugandan supermarket products** with **307 local WebP studio photos** and real **UGX** prices across all **11 exact approved categories** (strictly excluding *Gaming*, *China Mall / Chinatown*, *Phones & Tablets*, and *Computing*).

---

## Project Structure

```text
taata-owen-supermarket/
├── frontend/                  # React (Vite) + Tailwind CSS + PWA
│   ├── public/
│   │   ├── manifest.json      # PWA install manifest
│   │   ├── sw.js              # Service worker (offline shell + caching)
│   │   ├── icon.svg
│   │   └── products/          # 307 local product WebP photos
│   ├── src/
│   │   ├── components/        # Header, ProductCard, ProductShelf, CartDrawer, Footer, AskOwenWidget
│   │   ├── context/           # StoreContext (Cart, Wishlist, Auth, Orders, Reviews, Admin CRUD)
│   │   ├── data/products.json # 307 curated real Ugandan products (UGX)
│   │   ├── lib/               # firebase.js, constants.js
│   │   └── pages/             # Home, Category/Search, ProductDetail, Cart, Checkout, TrackOrder, Account, Help, Admin
│   └── .env.example
├── backend/                   # Node.js + Express API (Render-ready)
│   ├── routes/
│   │   ├── payments.js        # MTN MoMo + Airtel Money + Merchant Codes + Webhooks
│   │   ├── chat.js            # "Ask Owen" AI assistant (Gemini + Groq fallback + RAG)
│   │   └── imagekit.js        # ImageKit signed upload auth
│   ├── data/products.json     # Catalog seed for API & AI search
│   ├── server.js              # Express server with /health for UptimeRobot
│   └── .env.example
├── firestore.rules            # Production-grade Cloud Firestore Security Rules
└── scripts/
    └── fetch_curated_ug.mjs   # Repeatable real Ugandan catalog fetcher
```

---

## Local Quick Start

### 1. Run the Frontend (Works Immediately Out of the Box!)
```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```
Open `http://localhost:5173`. Even before adding Firebase/API keys, the full storefront, 307 real Ugandan products, search, cart, 3-step products-only checkout, order tracking, "Ask Owen" assistant, and `/admin` console work seamlessly in local demo mode.

### 2. Run the Backend API (Optional Locally, Required on Render)
```powershell
cd backend
copy .env.example .env
npm.cmd install
npm.cmd run dev
```
Health check: `http://localhost:5000/health`

---

## Critical Checkout Rule (Products Only)
- Customers pay **ONLY for the products** at checkout (`Total Payable Now = Products Subtotal − Promo Discount`).
- Delivery fees are **never** hardcoded into the online payment total.
- Every checkout screen, cart drawer, receipt, and AI response clearly informs the customer that **delivery fees are agreed with support via call/WhatsApp after placing the order** (and **in-store pickup is FREE**).

---

## Deployment Guide

### 1. Firebase (Auth + Firestore)
1. Create a Firebase project at `https://console.firebase.google.com`.
2. Enable **Authentication** → Email/Password and Google Sign-In.
3. Create a **Cloud Firestore** database (Production mode).
4. Deploy security rules from `firestore.rules`:
   ```powershell
   npx firebase-tools deploy --only firestore:rules
   ```
5. Add your Web App keys into `frontend/.env` (`VITE_FIREBASE_*`).
6. Set your admin user's `users/{uid}.role = "admin"` in Firestore (or custom claim `admin: true`).

### 2. ImageKit (Fast CDN Media Uploads)
1. Create a free ImageKit account at `https://imagekit.io`.
2. Copy `Public Key`, `Private Key`, and `URL Endpoint` into `backend/.env` and `frontend/.env`.
3. `GET /api/imagekit/auth` handles secure signed uploads from `/admin`.

### 3. Render (Backend API)
1. Push this repo to GitHub.
2. On `https://render.com`, create a **Web Service**:
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
3. Add all environment variables from `backend/.env.example` (including `GEMINI_API_KEY`, `GROQ_API_KEY`, `MTN_MOMO_*`, `AIRTEL_*`, `IMAGEKIT_*`, `FRONTEND_URL`).

### 4. UptimeRobot (Keep Render Awake)
1. Create a free monitor at `https://uptimerobot.com`.
2. Type: **HTTP(s)**, URL: `https://<your-render-service>.onrender.com/health`, Interval: **5 minutes**.
