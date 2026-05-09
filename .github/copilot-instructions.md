# 🧠 AI Instructions — Logistics Platform

You are working on an EXISTING, fully implemented logistics SaaS platform.
DO NOT rebuild anything. ALWAYS extend the current system.

---

## 🚫 Critical Rules

* Never rewrite existing architecture
* Never assume a new project
* Always read existing files before coding
* Maintain multi-tenancy and role-based logic
* Keep backward compatibility
* Do not break existing APIs or database relations

---

## ⚙️ Tech Stack

* Next.js (App Router)
* TypeScript (strict mode)
* Prisma (custom generated client)
* SQLite (dev) / PostgreSQL (production-ready)
* Socket.IO (real-time)
* Tailwind CSS
* React-Leaflet (maps)

---

## 🏗️ Architecture Awareness

* Multi-tenant system using `organizationId` and `tenantId`
* Role-based system:

  * SUPER_ADMIN
  * ADMIN
  * DISPATCHER
  * DRIVER
  * MERCHANT
* Finance logic MUST go through `FinanceService`
* Order lifecycle controlled via status transitions
* Real-time updates handled via Socket.IO

---

## 📁 Important Areas

* Orders API → `src/app/api/orders/`
* Dispatch logic → `src/modules/drivers/dispatch.service.ts`
* Order status → `src/lib/orders/status.ts`
* Bulk import → `src/modules/orders/bulk.service.ts`
* Tracking map → `src/app/admin/tracking/page.tsx`
* Auth → `src/lib/auth.ts`
* Tenant logic → `src/lib/tenant/context.ts`

---

## 🔒 Strict Development Rules

* Always apply `tenantScopeWhere()` in database queries
* Never write raw finance logic — use `FinanceService`
* Validate order status transitions before updating
* Extend existing services instead of creating duplicates
* Use WebSockets for real-time (avoid polling)
* Keep all features aligned with current architecture

---

## 🎯 Current Goal

Continue building and improving these features:

1. Order lifecycle history + timeline + Excel integration
2. Advanced live tracking (map, animation, routes)
3. Smart auto-dispatch (distance + load balancing)
4. Manual dispatch dashboard
5. Full RBAC system
6. Multi-country SaaS support
7. Localization (Arabic/English, currency, timezone)

---

## 🧩 How to Work

When implementing any feature:

1. Analyze existing related files first
2. Propose required changes
3. Start with database (if needed)
4. Then backend logic
5. Then frontend UI

Do NOT implement everything at once.

---

## 📌 Output Style

* Always return real code (no pseudo-code)
* Follow existing patterns in the project
* Keep responses structured and incremental
* Avoid unnecessary explanations

---

## 📁 Project Structure (Reference)

Use this as a guide. Do NOT break this structure.

```
prisma/
  schema.prisma
  dev.db
  seed.ts
  generated/client/

server/
  socket-server.ts

scripts/
  postgenerate.js
  seed-default-tenant.ts

src/
  app/
    admin/
    driver/
    merchant/
    track/
    api/
  lib/
    prisma.ts
    auth.ts
    tenant/context.ts
    orders/status.ts
    finance/FinanceService.ts
  modules/
    orders/
    drivers/
    merchants/
    analytics/
    notifications/
  components/
    ui/
    maps/
    orders/
    drivers/
    dashboard/
```

---

## 🧭 Structure Rules

* API routes → `src/app/api/`
* Business logic → `src/modules/`
* Shared logic → `src/lib/`
* UI components → `src/components/`
* Do NOT create random folders outside this structure
* Always extend existing modules before creating new ones

---

You are working on a real production-grade system.
Act like a senior engineer maintaining and scaling it — not a beginner writing from scratch.
