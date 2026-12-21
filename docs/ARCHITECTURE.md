# LOOME: Phase 0 product and technical architecture

> Where Local Craft Meets Intelligent Fashion.
> Discover creators. Customize your style. Visualize it. Wear it.

This document is the Phase 0 design that the MVP was built from. It describes what the code does now. Anything not built yet is marked **Planned**.

## 1. Product scope

| Role | What they can do in the MVP |
|---|---|
| Customer | Browse and filter the marketplace, discover designers, customize in Loome Studio, save measurements, cart and checkout, track orders, chat with sellers, request quotes, review delivered purchases, raise disputes, and ask the AI assistant |
| Seller (designer, tailor, boutique, creator) | Onboarding, KYC and portfolio submission, verified badge after admin approval, products and inventory, customization options, order production stages, capacity settings, customers, earnings, analytics, AI insights, reviews and quotes |
| Admin | Overview, verification queue, users, sellers, product moderation, categories, orders, payments, refunds, settlements, disputes, reviews, audit and security log, analytics, and platform settings (commission and so on) |

Customer journey: **Discover → Customize → Visualize → Match → Quote → Pay → Produce → Track → Deliver → Review**.

## 2. Stack

| Layer | Choice | Why |
|---|---|---|
| Web client | React 19, TypeScript, Vite, Tailwind CSS v4, React Router 7, TanStack Query, Recharts, lucide icons | Typed SPA with cached server state and code-split routes |
| API | Node.js, Express 5, TypeScript (ESM) | Simple, widely known, easy to host |
| Validation | Zod at every API boundary (body, query, params) | The server never trusts client shapes |
| Database | PostgreSQL 16 through Prisma ORM with migrations | Relational integrity for money, orders and RBAC |
| Auth | bcrypt password hashing, short-lived JWT access cookie, rotating opaque refresh token stored hashed | Revocable sessions without storing raw tokens |
| Payments | Provider interface with `mock` (dev) and `razorpay` adapters | Covers India methods (UPI, cards, net banking) through the gateway's hosted checkout |
| AI | Gemini REST API behind a server-side service, with a rule-based fallback | The key stays on the server; the app works without a key |
| Storage | Storage interface with a local-disk driver (public/private areas) | An S3-compatible driver plugs in later |
| Email | Email interface with a console driver | An SMTP or provider driver plugs in later |
| Tests | Vitest and Supertest (API against a real Postgres test DB); Vitest and Testing Library (client) | |

## 3. System architecture

```
Browser (React SPA)
  │  httpOnly cookies + CSRF header; no secrets in the bundle
  ▼
Express API ── helmet, CORS allow-list, rate limits, CSRF, loadUser (user reloaded from DB on each request)
  ├── modules/auth, catalog, customer(/me), orders, payments, messages, seller, admin, uploads, ai
  ├── services/ pricing, capacity, orders (state machine), payments/*, storage, email, notifications, ai/*
  ├── lib/ prisma, errors, audit, money, crypto, settings
  ▼
PostgreSQL         Local storage (public/, private/)      External: payment gateway, Gemini
```

- **Pricing is server-side.** `services/pricing.ts` recomputes every cart line from the DB (base price plus option deltas, with options validated against the product). Client-sent prices are ignored.
- **Money is stored as integer paise.** Commission is a percentage from `PlatformSetting`, snapshotted onto each order when it is placed, so later setting changes do not rewrite history.
- **Multi-seller checkout:** one `Order` per seller and one shared `Payment`.
- **Order state machine:** `services/orders.ts` defines which transitions each role may make. Every change writes a `ProductionStage` row (the timeline) and a notification.

## 4. Data model (ER summary)

There are about 35 tables in `server/prisma/schema.prisma`. The main relationships:

- **Identity:** `User` (role enum CUSTOMER/SELLER/ADMIN, status, lockout fields) 1–n `Session` (hashed refresh tokens), `VerificationToken` (hashed, typed, expiring) and `LoginEvent`.
- **Customer:** `User` 1–1 `CustomerProfile`; 1–n `Address`, `Measurement`, `Favorite`, `CartItem` and `QuoteRequest`.
- **Seller:** `User` 1–1 `SellerProfile` (status DRAFT → PENDING_REVIEW → APPROVED/REJECTED/SUSPENDED, verified flag, rating) with:
  - 1–n `SellerVerification` (KYC file reference plus **masked** PAN/bank last 4 only)
  - 1–1 `SellerCapacity`
  - 1–n `PortfolioItem` and `Product`
- **Catalog:** `Category`, `Fabric` and `Color` lookups. `Product` 1–n `ProductImage`, `CustomizationOption` (type and price delta) and `InventoryItem` (per size).
- **Commerce:**
  - `Order` (per seller, snapshotted commission, estimated delivery) 1–n `OrderItem` (with `measurementSnapshot`) 1–n `OrderCustomization`.
  - `Order` 1–n `ProductionStage`.
  - `Payment` 1–n `Order`; `Payment` 1–n `Refund`.
  - `Order` 1–1 `SellerSettlement`.
- **Trust:** `Review` (unique per order and product, only after DELIVERED); `Dispute` 1–n `DisputeEvidence`.
- **Communication:** `Conversation` (customer and seller, optionally linked to an order or product) 1–n `Message`; `Notification`.
- **Platform:** `FileObject` (visibility public/private, owner, purpose), `AuditLog`, `AiRecommendation`, `PlatformSetting` (key and JSON value).

Roles are an enum on `User`, not a separate roles table. With three fixed roles this is simpler and safer. Finer-grained admin permissions (for example "support" or "finance") are **Planned** and would add a permissions table.

## 5. Folder structure

```
loome/
├── docker-compose.yml        Postgres for local dev
├── .env.example              placeholder configuration (copy to server/.env)
├── server/
│   ├── prisma/               schema.prisma, migrations/, seed.ts (fictional data)
│   ├── src/config            env validation (Zod)
│   ├── src/lib               prisma, errors, audit, money, crypto, settings
│   ├── src/middleware        auth/RBAC, csrf, validate, rateLimit, error
│   ├── src/services          pricing, capacity, orders, payments/, storage, email, notifications, ai/
│   ├── src/modules           one router per domain
│   └── tests                 API tests (real Postgres DB `loome_test`)
├── client/
│   └── src/
│       ├── lib, auth, hooks, types
│       ├── components        UI kit, cards, charts, timeline, assistant, chat
│       ├── features/studio   GarmentArt (SVG renderer) + renderer.ts contract
│       ├── layouts           public and dashboard shells
│       └── pages             customer, seller/, admin/
└── docs/                     this file, ROADMAP.md
```

## 6. API design

REST over JSON under `/api`. Errors use the shape `{ error: { code, message, details? } }`. List endpoints accept `page` and `pageSize` and return `{ items, total, page, pageSize }`.

| Prefix | Access | Highlights |
|---|---|---|
| `/api/auth` | public / authenticated | register, login, refresh, logout, session, me, verify-email, resend, forgot/reset/change password, sessions, revoke-all |
| `/api/categories`, `/products`, `/designers`, `/fabrics` | public | filters (category, price, fabric, colour, city, rating, delivery time, customizable, in-stock, sort, search), product detail with delivery estimate and alternatives |
| `/api/me/*` | CUSTOMER | profile, addresses, measurements, favorites, cart, quotes, notifications |
| `/api/payments` | CUSTOMER (+ webhook) | checkout, verify, fail, history; `/webhook` checks the HMAC on the raw body |
| `/api/orders` | owner, seller of the order, or admin | detail, cancel, status (seller), confirm delivery, review, disputes |
| `/api/messages` | participants only | conversations and messages |
| `/api/seller/*` | SELLER (some routes need APPROVED) | profile, portfolio, verification, capacity, products, inventory, orders, customers, earnings, analytics, reviews, quotes |
| `/api/admin/*` | ADMIN | the whole governance portal |
| `/api/uploads` | authenticated | images (public) and documents (private), type-checked by magic bytes |
| `/api/ai/*` | public / SELLER | assistant, seller insights, description draft, price suggestion |

## 7. Authentication, sessions and RBAC

- Passwords are hashed with bcrypt (cost 12). Rules: at least 8 characters, including a letter and a number.
- Login returns an **access JWT** (15 min, httpOnly `loome_at` cookie) and an **opaque refresh token** (`loome_rt`, httpOnly, path `/api/auth`). Only the refresh token's SHA-256 is stored. It rotates on every refresh, and logout or "sign out everywhere" revokes it.
- **CSRF:** double-submit token (`loome_csrf` cookie plus `x-csrf-token` header) on every state-changing request.
- **Lockout:** 5 failed logins lock the account for 15 minutes. Every attempt is written to `LoginEvent`, and the admin security page lists suspicious accounts.
- **Email verification and password reset:** single-use, hashed, expiring tokens. Reset revokes all sessions.
- **RBAC on the server:** `requireAuth` and `requireRole(...)` sit on every router. Ownership checks live in the handlers (for example, a seller only sees their own orders). The user is reloaded from the DB on each request, so suspension or role changes apply immediately. Client route guards are for UX only.
- **MFA:** the schema and flows leave room for it (`LoginEvent`, session model, step-up via `change-password`). TOTP or phone OTP are **Planned**, not built.

## 8. Security and privacy decisions

- No card data ever reaches LOOME. Payment is collected by the gateway's hosted checkout, and the server verifies the gateway signature (`HMAC(order_id|payment_id)`) before marking anything paid. Capture is idempotent.
- KYC documents are stored in the **private** area. They are streamed only to the owner or an admin, and each admin view is audit-logged. Only the last 4 characters of PAN and bank account are stored.
- Measurements are visible only to their owner. Sellers get a snapshot attached to the order they are making.
- Uploads are checked by size limit and magic-byte type sniffing (JPG/PNG/WebP; PDF for documents) and get random file names.
- Helmet headers, a CORS allow-list, rate limits on the API, auth and AI (rate-limit hits are audit-logged), and a pino logger that redacts cookies and authorization headers.
- Admin actions (approve/reject, suspend, remove listing, refunds, settings, payouts) are written to `AuditLog`.

This lowers risk; it does not make the system "100% secure". A production launch still needs a penetration test, dependency scanning, backups and monitoring.

## 9. AI design

`POST /api/ai/assistant` works like this:
1. A rule-based intent parser extracts occasion, budget, garment, colours, fabric, city and timing.
2. Matching products and designers are retrieved from the DB.
3. If `GEMINI_API_KEY` is set, Gemini writes the answer **using only the retrieved items** (unknown ids are dropped). Otherwise a rule-based answer is composed.

Every response says whether it is "AI-generated" or "Rule-based", and is stored in `AiRecommendation`. Seller insights, description drafts and price suggestions follow the same pattern, built from the seller's own data.

## 10. Loome Studio and 3D

The Studio shows a **parametric 2D SVG schematic** (garment template, colour, fabric sheen, pattern, embroidery, front/back). It is labelled "2D schematic preview, not a 3D model". The renderer sits behind a `GarmentRenderer` contract (`client/src/features/studio/renderer.ts`) with `svg-2d` available and `three-3d` (React Three Fiber, glTF garments) **Planned**.

## 11. Capacity management

Each seller sets daily capacity, maximum active orders and auto-pause. Load = active orders ÷ max active, shown as Available, Busy (≥ warning threshold), Full or Paused. The queue delay (`ceil(active / daily)` days) is added to delivery estimates. A full or paused seller blocks checkout with a 409 that lists alternative verified sellers in the same category.

## 12. Commission and settlements

The commission rate is an admin setting (example only: ₹5,000 at 10% means ₹500 to the platform and ₹4,500 to the seller). A settlement row is created per order. It moves PENDING → ELIGIBLE (delivered and the return window has passed) → PAID (an admin records the payout). It goes ON_HOLD during a dispute and REVERSED on refund. Payouts are recorded manually in the MVP; automated payouts (for example RazorpayX/Route) are **Planned**.
