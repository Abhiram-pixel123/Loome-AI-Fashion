# LOOME roadmap and feature status

Status labels:
- **Implemented:** works end to end in this codebase and is covered by tests or a manual check.
- **Prototype:** works, but with a simulated or simplified piece.
- **Planned:** designed for, not built.

## Feature status

| Area | Status | Notes |
|---|---|---|
| Registration, login, logout, sessions, refresh rotation, lockout, CSRF, RBAC | Implemented | |
| Email verification and password reset | Implemented | Sent through the job queue; SMTP driver for real email, console driver in development |
| Two-step sign-in (authenticator app, TOTP) | Implemented | Required for admins by default (`MFA_REQUIRED_ROLES`), optional for customers and sellers. 10 one-time backup codes. Secrets encrypted at rest, codes cannot be replayed |
| Phone OTP / SMS sign-in | Planned | Needs an SMS provider |
| Seller onboarding, KYC upload, admin review, verified badge | Implemented | Admin decides manually; no automated KYC provider |
| Marketplace, filters, search, product page, designer discovery | Implemented | |
| Loome Studio customization with live pricing | Implemented | |
| Studio visual preview | Prototype | Parametric 2D SVG, clearly labelled. 3D (React Three Fiber) is Planned |
| Measurements (private), addresses, favorites, cart | Implemented | |
| Checkout and payment verification | Prototype | Simulated gateway with real HMAC verification. Razorpay adapter written, not yet tested with live keys |
| Order lifecycle (Placed → Delivered), timeline, notifications | Implemented | In-app notifications only; email/SMS/push Planned |
| Capacity management, queue-aware delivery estimates, auto-pause, alternatives | Implemented | |
| Quotes (customer request → seller offer → add to cart) | Implemented | |
| Chat between customer and seller | Implemented | Live updates over server-sent events, shared across API servers via Redis. Private photo attachments, visible only to the two people in the conversation |
| Live notifications | Implemented | The bell updates without refreshing. Push notifications to phones are Planned |
| Typing indicators, read receipts updating live | Planned | |
| Reviews (only after a delivered purchase) | Implemented | |
| Cancellations and refunds | Prototype | Refund record and status are real; with the mock provider no money moves |
| Disputes (return, alteration, reproduction) with evidence | Implemented | |
| Commission (admin setting, snapshotted per order) and settlements | Implemented | Payouts recorded manually by admin; automated payouts Planned |
| Seller dashboard, analytics, earnings, customers | Implemented | |
| Admin portal (verification, users, sellers, moderation, orders, payments, refunds, disputes, reviews, audit/security, analytics, settings) | Implemented | |
| AI shopping assistant | Prototype | Gemini when a key is set, rule-based otherwise; both grounded in catalog data and labelled |
| Seller AI insights, description draft, price suggestion | Prototype | Rule-based from the seller's own data; Gemini drafts text when configured |
| File storage | Implemented | Local disk (development), any S3-compatible bucket (tested against an S3 emulator), or Vercel Blob |
| Horizontal scaling | Implemented | Stateless API servers behind nginx; Redis for rate limits, cache and job queue; separate workers; tested with 3 servers and a server failure under load (docs/SCALING.md) |
| Monitoring | Implemented | Liveness/readiness probes, Prometheus metrics, request IDs in logs |
| Image optimization / CDN | Planned | Long-lived cache headers are in place for a CDN |
| Conversion and funnel analytics | Planned | Current analytics count orders, sales and statuses |
| Premium seller plans, featured listings, promoted placements | Planned | |
| Mobile apps | Prototype | Installable web app (Android and iPhone), native Android APK built on GitHub, iOS project ready (needs an Apple Developer account to install). Not yet in Google Play or the App Store |

## Build phases (10 sprints)

1. **Foundation:** repo, env validation, Prisma schema and migrations, error handling, logging, seed data. *Done*
2. **Auth and RBAC:** register, login, sessions, CSRF, lockout, verification tokens, role guards. *Done*
3. **Seller onboarding and verification:** profiles, portfolio, private KYC upload, admin review, badge. *Done*
4. **Catalog:** categories, products, images, options, inventory, filters, designer pages. *Done*
5. **Loome Studio:** option model, server-side pricing, 2D renderer behind the renderer contract. *Done*
6. **Cart, checkout and payments:** provider abstraction, mock + Razorpay adapters, idempotent capture, webhook. *Done (live Razorpay test pending)*
7. **Orders and capacity:** state machine, timeline, capacity load, delivery estimates, alternatives. *Done*
8. **Trust:** reviews, cancellations, refunds, disputes, settlements, commission settings. *Done*
9. **Communication and AI:** chat, notifications, quotes, assistant, seller insights. *Done*
10. **Hardening:** tests, accessibility, SEO, responsive QA, docs. *Done for MVP*

## Next steps after the MVP

1. Test Razorpay in test mode with real keys, and wire the webhook URL.
2. ~~Add an SMTP or email-provider driver and an S3-compatible storage driver.~~ Done in the scaling phase.
3. ~~Add TOTP MFA for admins and sellers.~~ Done: two-step sign-in, required for admins.
4. Build the 3D Studio renderer (React Three Fiber with glTF garment templates) behind the existing contract.
5. Deploy: managed Postgres, a container host for the API, a static host/CDN for the client, backups, monitoring, error tracking.
6. Security review: penetration test, dependency scanning, secret rotation.
