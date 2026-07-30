## Loome — Advanced Marketplace Features

This is a very large scope (24 feature areas). Building all of it well takes several passes, so it's phased. Each phase is independently shippable and reuses the existing Editorial Atelier design system, header/footer, auth, roles, and badge system. Nothing existing gets redesigned.

### Phase 1 — Signature + core trust (build first)

**Loome Studio** (`/studio-design`) — the centerpiece. Guided multi-step wizard: garment type → fabric → colors → sleeve → neckline → fit → embroidery → inspiration upload → measurements/AI size → AI style suggestions → Tailor Match designer → price + delivery estimate → confirm. Includes draft saving, resume, share link, price estimator, sustainability score, and a placeholder panel for 3D preview.

**Live Order Production Tracking** — replaces the generic order status with a 12-stage timeline (Accepted → Measurements → Fabric → Pattern → Cutting → Stitching → Embroidery → QC → Packaging → Pickup → Out for Delivery → Delivered). Sellers advance stages from the studio; customers see live updates via realtime and get a notification per stage.

**Designer Portfolio** — expands the existing `/designers/$id` page with about, story, years of experience, specializations, certifications, work gallery, reviews, response time, completion rate, delivery success rate, badges, level, contact links, and a 30–60s intro video upload.

### Phase 2 — Customer discovery & personalization

- **Personalized Style Quiz** — extends the existing AI Stylist quiz with fits, size info, and favorite fabrics; results feed recommendations platform-wide.
- **Outfit Comparison Tool** — side-by-side compare of price, fabric, rating, delivery, sustainability, seller reputation, customization, sizes.
- **Event Planner** — pick event + budget, get complete outfit combinations and matching designers.
- **Digital Lookbook** — per-seller collections, seasonal releases, videos, featured products.
- **Group Shopping** — shared wishlists/carts, outfit voting, comments, invite links.
- **Appointment Booking** — video consult, store visit, measurement session, design consult; availability, reminders, history.

### Phase 3 — AI intelligence layer

- **AI Customer Support** assistant (product Q&A, order tracking, returns, sizing, escalation)
- **AI Fashion Forecast** dashboard with charts (colors, fabrics, seasonal demand, trends)
- **AI Return Prediction** badges (low/medium/high) with mitigation tips
- **AI Delivery Prediction** that updates as order stages advance

### Phase 4 — Community & growth

- Fashion Community feed (posts, likes, comments, saves, follows)
- Fashion Challenges with rewards and featured placement
- Live Shopping sessions
- Advanced Referral Program (wallet credits, points, coupons)

### Phase 5 — Seller & admin business layer

- Seller Academy with course progress
- Advanced Business Insights (revenue trends, CLV, repeat customers, peak hours, conversion, AOV, AI suggestions)
- Smart Commission Engine (admin-configurable by level/category/promo/plan/season, transparent seller breakdown)
- Fabric Marketplace (suppliers → fabrics → designer → stitching order)
- Designer Collaboration with revenue sharing

### Technical notes

- Backend: Lovable Cloud. New tables per phase with GRANTs + RLS scoped to `auth.uid()` and role checks; realtime enabled on order stage events.
- AI: Lovable AI Gateway (Gemini Flash for text/vision, Pro for forecasting). All AI calls run in `createServerFn` handlers.
- Storage: new private buckets for intro videos, lookbook media, community photos, inspiration uploads, with owner-scoped policies.
- Mock/placeholder data used only where a real signal doesn't exist yet (3D preview, courier/weather feeds), behind a clean interface so a real service can drop in later.
- All new routes get their own `head()` metadata; every new surface reuses existing components and tokens.

I'll start with Phase 1 unless you want a different order.