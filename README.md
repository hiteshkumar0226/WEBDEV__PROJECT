# Atelier Supply — Studio Hardware Marketplace & Order Fulfillment Platform

**Web Development 3 — Capstone Project**
{ NAME - HITESH KUMAR
  ROLL- 2501010133  }
  ( Deploy link - https://ateliersu.netlify.app) 
Atelier Supply is a complete, industry-oriented full-stack multi-vendor e-commerce and order fulfillment platform built with React, TypeScript, Tailwind CSS, Node.js, and Express, with full serverless deployment support for Netlify.

---

## A. Problem Statement

Independent industrial design studios, hardware fabricators, and creative offices struggle with fragmented procurement workflows when sourcing specialized studio hardware (precision lighting, CNC input peripherals, acoustic panels, and workstation mounts). Buyers rely on disconnected spreadsheets, manual email quotes, and inconsistent order tracking, while small hardware vendors lack unified inventory reservation, order fulfillment pipelines, and platform governance tools.

**Target Users**
- **Customers (Design Studios, Architects, Engineers):** Teams and individual buyers purchasing studio hardware with live inventory verification and order tracking.
- **Vendors (Hardware Makers & Studios):** Independent manufacturers listing hardware SKUs, managing stock counts, and fulfilling incoming purchase orders.
- **Administrators (Platform Operations):** Operators managing user accounts, role permissions, marketplace orders, and audit logs.

**Why This Application Is Needed**
A unified multi-actor platform eliminates stock overselling, provides transparent fulfillment tracking (`Pending → Processing → Shipped → Delivered`), enforces strict role-based access control (RBAC) across every API route, and gives evaluators and teams an end-to-end REST API backed by schema validation and persistent storage.

---

## B. Solution & Technology Stack

### Proposed Solution & Implemented Features
Atelier Supply provides a unified single-page storefront paired with an Express REST API:
- **Interactive Storefront Catalog:** Real-time search, category filtering, stock-availability filtering, price sorting, and technical specification modals.
- **Transactional Cart & Checkout:** Slide-over cart drawer with quantity steppers, shipping address & payment method selection (`Corporate Card`, `Invoice Net-30`, `Cash on Delivery`), atomic server-side stock deduction, and server-computed order totals.
- **Customer Order Tracking:** Visual multi-step fulfillment timeline (`Pending`, `Processing`, `Shipped`, `Delivered`) and self-service cancellation of `Pending` orders with automatic inventory restoration.
- **Vendor Studio Dashboard:** SKU inventory CRUD (`POST`, `PUT`, `DELETE`), one-click starter SKU cloning, live revenue/units-sold analytics, and order fulfillment status transitions.
- **Admin Governance Console:** First-run administrator claim workflow, global GMV & order metrics, user role/suspension controls, global order oversight, and an immutable audit trail.
- **Built-In Actor-Wise API Explorer:** Interactive documentation view inside the app allowing live HTTP requests against the backend.

### Technology Stack
| Layer | Technology / Library | How It Solves the Problem |
|---|---|---|
| **Frontend UI** | React 19, TypeScript, Vite 8 | Modular, type-safe SPA components with fast Vite bundling and responsive state management. |
| **Styling & Icons** | Tailwind CSS v4, Lucide React | Consistent design system, accessible contrast, and crisp functional icons. |
| **Backend Server** | Node.js 22, Express 4 | Structured RESTful API with middleware pipelines for authentication, RBAC, and error handling. |
| **Validation** | Zod | Strict runtime schema validation for every request payload, rejecting malformed inputs with structured field errors. |
| **Authentication & Security** | Node `crypto` (`scrypt` + HMAC-SHA256 JWT) | Salted `scrypt` password hashing, timing-safe comparisons, and stateless Bearer JWT authorization stored strictly in React memory. |
| **Persistence** | Transactional File-Backed Store (`src/server/db.ts`) | Mutex-queued atomic JSON persistence (`data/atelier-supply-db.json` locally; `/tmp/atelier-supply-db.json` in serverless environments) with relational IDs and initial catalog seeding. |
| **Deployment** | Netlify (`netlify.toml`, `serverless-http`) | Wraps the Express application inside `netlify/functions/api.ts` so frontend static assets and `/api/*` routes deploy seamlessly together on Netlify. |

---

## C. How to Run the Application

### 1. Prerequisites
- **Node.js** `v20.x` or `v22.x` (tested on Node `v22.23.5`)
- **npm** `v10+`
- **Git**

### 2. Clone the Repository
```bash
git clone <your-repository-url>
cd atelier-supply
```

### 3. Install Dependencies
```bash
npm install
```

### 4. Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Available environment variables:
- `PORT` (optional, defaults to `3000`)
- `JWT_SECRET` (optional in dev; recommended 32+ character secret in production)
- `ADMIN_PASSCODE` (optional server passcode for admin claim/recovery; leave empty for first-run UI admin claim)
- `CORS_ORIGIN` (optional comma-separated origins for cross-origin deployments)

### 5. Database Setup & Initialization
No external database server installation is required. On first boot, `src/server/db.ts` automatically creates and seeds `data/atelier-supply-db.json` (or `/tmp/atelier-supply-db.json` on Netlify Functions) with 6 curated studio hardware SKUs, sample vendor studios, and historical sample orders.

### 6. Run the Application Locally (Full-Stack Dev Mode)
Start the unified Express backend and Vite frontend middleware on port `3000`:
```bash
npm run dev
```

### 7. Build & Run in Production Mode
```bash
npm run build
NODE_ENV=production npm start
```

### 8. Application Access URLs
- **Frontend & API Server (Local):** `http://localhost:3000`
- **Health Check Endpoint:** `http://localhost:3000/api/health`

### 9. Deploy to Netlify
This repository includes `netlify.toml` and `netlify/functions/api.ts`:
1. Push your repository to GitHub.
2. Connect the repository in **Netlify → Add new site → Import an existing project**.
3. Netlify automatically detects `netlify.toml`:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
   - **Functions directory:** `netlify/functions`
4. Add environment variables in **Netlify Site Settings → Environment variables** (e.g., `JWT_SECRET` and optionally `ADMIN_PASSCODE`).
5. Deploy. All `/api/*` requests are automatically routed to `/.netlify/functions/api/:splat`, and SPA routes fall back to `/index.html`.

---

## D. Actors / User Roles

### 1. Public / Guest
- **Responsibilities & Permissions:** Browse active products, search/filter by category or stock, inspect technical specifications, and register a new Customer or Vendor account.

### 2. Customer (`customer`)
- **Responsibilities & Permissions:**
  - Register, authenticate, and manage personal profile (`name`, `company`, `location`).
  - Add in-stock hardware items to cart and place orders (`POST /api/orders`).
  - View personal order history and live fulfillment status (`GET /api/orders/my-orders`).
  - Cancel `Pending` orders (`PATCH /api/orders/:id/cancel`), automatically restoring product stock.

### 3. Vendor (`vendor`)
- **Responsibilities & Permissions:**
  - All Customer profile permissions plus vendor storefront management.
  - Create new product SKUs (`POST /api/products`), edit pricing/stock/details (`PUT /api/products/:id`), and archive products (`DELETE /api/products/:id`) owned by their studio.
  - Clone starter SKUs for rapid onboarding (`POST /api/vendor/adopt-demo`).
  - View incoming orders containing their products (`GET /api/vendor/orders`), inspect sales analytics (`GET /api/vendor/analytics`), and advance order fulfillment (`Pending` → `Processing` → `Shipped` → `Delivered`).

### 4. Admin (`admin`)
- **Responsibilities & Permissions:**
  - Claim initial administrator access via first-run bootstrap (`POST /api/admin/claim`).
  - View platform-wide KPIs, revenue, and order status distribution (`GET /api/admin/overview`).
  - List all users (`GET /api/admin/users`) and update roles or suspend/activate accounts (`PATCH /api/admin/users/:id`).
  - Oversee all marketplace orders (`GET /api/admin/orders`), update any order status, and inspect security/fulfillment audit logs (`GET /api/admin/audit-logs`).

---

## E. Actor-Wise API Documentation

All API responses follow a consistent JSON envelope:
```json
{
  "success": true,
  "message": "Human-readable status message",
  "data": {}
}
```
Protected routes require the HTTP header:
`Authorization: Bearer <jwt_token>`

---

### Actor: Public / Catalog

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/health` | None | Check API health and active product count |
| `GET` | `/api/products` | None | Browse products (`?search=`, `?category=`, `?inStock=true`, `?sort=`) |
| `GET` | `/api/products/:id` | None | Get single product details by ID |

**Example Request:**
`GET /api/products?category=Lighting&inStock=true`

**Example Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Products retrieved",
  "data": {
    "products": [
      {
        "id": "PRD-1001",
        "sku": "NF-ARC-01",
        "name": "Arco Articulated Task Lamp",
        "category": "Lighting",
        "price": 285,
        "stock": 18,
        "vendorName": "Nordic Form Hardware Co.",
        "active": true
      }
    ],
    "categories": ["Lighting", "Input Hardware", "Acoustics"],
    "total": 1
  }
}
```

---

### Actor: Customer (`customer`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/users/register` | None | Register a new Customer or Vendor account |
| `POST` | `/api/users/login` | None | Login and receive Bearer JWT token |
| `GET` | `/api/users/profile` | Bearer JWT | View authenticated user profile |
| `PUT` | `/api/users/profile` | Bearer JWT | Update authenticated user profile |
| `POST` | `/api/orders` | Bearer JWT | Place a new order and deduct product stock |
| `GET` | `/api/orders/my-orders` | Bearer JWT | View personal orders |
| `PATCH` | `/api/orders/:id/cancel` | Bearer JWT | Cancel a `Pending` personal order |

**Example Request (`POST /api/users/register`):**
```json
{
  "name": "Riya Sharma",
  "email": "riya@designlab.in",
  "password": "Password123!",
  "role": "customer",
  "company": "DesignLab Studio",
  "location": "Delhi, India"
}
```

**Expected Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Account registered successfully",
  "data": {
    "user": {
      "id": "USR-CUS-4A1F9B",
      "name": "Riya Sharma",
      "email": "riya@designlab.in",
      "role": "customer",
      "status": "active",
      "company": "DesignLab Studio",
      "location": "Delhi, India"
    },
    "token": "<jwt_bearer_token>"
  }
}
```

**Example Request (`POST /api/orders`):**
```json
{
  "items": [
    {
      "productId": "PRD-1001",
      "quantity": 2
    }
  ],
  "shippingAddress": "Delhi, India",
  "paymentMethod": "Corporate Card",
  "notes": "Deliver to studio reception"
}
```

**Expected Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Order placed successfully",
  "data": {
    "orderId": "ORD-1003",
    "status": "Pending",
    "totalAmount": 570
  }
}
```

---

### Actor: Vendor (`vendor`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/vendor/products` | Bearer JWT (`vendor`, `admin`) | View products owned by the vendor |
| `POST` | `/api/products` | Bearer JWT (`vendor`, `admin`) | Create a new product SKU |
| `PUT` | `/api/products/:id` | Bearer JWT (`vendor`, `admin`) | Update product price, stock, or details |
| `DELETE` | `/api/products/:id` | Bearer JWT (`vendor`, `admin`) | Archive product from active storefront |
| `POST` | `/api/vendor/adopt-demo` | Bearer JWT (`vendor`) | Clone starter studio SKUs into vendor catalog |
| `GET` | `/api/vendor/orders` | Bearer JWT (`vendor`, `admin`) | List orders containing this vendor's products |
| `PATCH` | `/api/orders/:id/status` | Bearer JWT (`vendor`, `admin`) | Update order fulfillment status |
| `GET` | `/api/vendor/analytics` | Bearer JWT (`vendor`, `admin`) | View vendor revenue, units sold, and stock metrics |

**Example Request (`POST /api/products`):**
```json
{
  "sku": "ST-TRAY-07",
  "name": "Anodized Studio Cable Tray",
  "category": "Desk Architecture",
  "description": "Precision-bent steel under-desk cable organizer with matte powder finish.",
  "specs": ["2mm cold-rolled steel", "Tool-free desk clamp"],
  "price": 125,
  "stock": 20
}
```

**Expected Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Product created successfully",
  "data": {
    "id": "PRD-1007",
    "sku": "ST-TRAY-07",
    "name": "Anodized Studio Cable Tray",
    "price": 125,
    "stock": 20,
    "active": true
  }
}
```

**Example Request (`PATCH /api/orders/ORD-1003/status`):**
```json
{
  "status": "Shipped"
}
```

**Expected Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Order status updated to Shipped",
  "data": {
    "id": "ORD-1003",
    "status": "Shipped"
  }
}
```

---

### Actor: Admin (`admin`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/admin/bootstrap-status` | None | Check whether initial admin account exists |
| `POST` | `/api/admin/claim` | None / Passcode | Claim first-run Admin account (locks after claim) |
| `GET` | `/api/admin/overview` | Bearer JWT (`admin`) | Platform KPIs, order status breakdown, audit feed |
| `GET` | `/api/admin/users` | Bearer JWT (`admin`) | List all registered accounts |
| `PATCH` | `/api/admin/users/:id` | Bearer JWT (`admin`) | Update user role or `active`/`suspended` status |
| `GET` | `/api/admin/orders` | Bearer JWT (`admin`) | List all orders across all customers and vendors |
| `GET` | `/api/admin/audit-logs` | Bearer JWT (`admin`) | Retrieve chronological security and order audit events |

**Example Request (`PATCH /api/admin/users/USR-CUS-4A1F9B`):**
```json
{
  "role": "vendor",
  "status": "active"
}
```

**Expected Response (`200 OK`):**
```json
{
  "success": true,
  "message": "User account updated",
  "data": {
    "id": "USR-CUS-4A1F9B",
    "role": "vendor",
    "status": "active"
  }
}
```

---

## Project Structure

```text
├── netlify/
│   └── functions/
│       └── api.ts              # Netlify Serverless Function wrapping Express app
├── netlify.toml                # Netlify build, functions bundler & /api/* redirects
├── server.ts                   # Local/Production Node + Express + Vite server (port 3000)
├── src/
│   ├── assets/images/          # Studio hardware product photography assets
│   ├── components/             # Modular React UI views & drawers
│   │   ├── ApiDocsView.tsx     # Interactive Actor-Wise API Explorer
│   │   ├── AuthModal.tsx       # Sign In, Registration & First-Run Admin Claim
│   │   ├── CartDrawer.tsx      # Slide-over cart & checkout form
│   │   ├── CatalogView.tsx     # Storefront hero, metrics, filters & product grid
│   │   ├── OrdersView.tsx      # Customer order tracking & cancellation
│   │   ├── TopBar.tsx          # 3-zone header navigation
│   │   └── WorkspaceView.tsx   # Profile, Vendor Studio & Admin Governance Console
│   ├── lib/
│   │   └── api.ts              # Typed frontend REST API client
│   ├── server/
│   │   ├── app.ts              # Express REST API routes & Zod validation
│   │   ├── auth.ts             # scrypt hashing, HMAC-SHA256 JWT & RBAC middlewares
│   │   └── db.ts               # Persistent transactional repository & initial seed
│   ├── shared/
│   │   └── types.ts            # Shared TypeScript interfaces across client & server
│   ├── App.tsx                 # Root application state & routing
│   ├── index.css               # Tailwind CSS v4 & typography variables
│   └── main.tsx                # React DOM mount
├── .env.example                # Environment variable template
├── index.html                  # HTML entry point & Google Fonts
├── package.json                # Scripts & dependencies
└── README.md                   # Complete Capstone Documentation
```
