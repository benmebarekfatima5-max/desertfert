# 01 — Technical Architecture

## 1. Style

Modular monolith, single Node.js 24 LTS runtime. One deployable unit locally
(`npm run dev` on Windows); the same unit deploys to a future server/cloud
without restructuring, and without cloud cost now.

## 2. Layers

```
┌─────────────────────────────────────────────────────────────┐
│ Presentation — Next.js App Router (server + client comps)   │
│  Pages per locale: /[locale]/...  UI only, no agronomy math │
├─────────────────────────────────────────────────────────────┤
│ Application services — use-cases, orchestration             │
│  FarmService, LabService, PlanService, ReportService        │
│  Input validation (zod), ownership checks, transactions     │
├─────────────────────────────────────────────────────────────┤
│ Domain — pure TypeScript, zero framework/DB imports         │
│  domain/units · domain/salinity · domain/nutrition          │
│  domain/engine · domain/crops/date-palm                     │
│  Deterministic, unit-tested (doc 08), snapshot-in → plan-out│
├─────────────────────────────────────────────────────────────┤
│ Persistence — Prisma ORM                                    │
│  SQLite (local MVP) → PostgreSQL (future, same schema)      │
│  Versioned migrations; no SQLite-specific types/features    │
└─────────────────────────────────────────────────────────────┘
        ▲
        │ reads only (Phase 5+)
  DesertFert AI assistant — explains plans, never computes doses
```

Rules:

- **Domain purity:** `domain/` imports nothing from Next.js, Prisma, or React.
  It receives plain snapshot objects and returns plain result objects. This is
  what makes the engine auditable and independently testable.
- **UI never computes agronomy.** Pages display engine output verbatim.
- **Services are the only layer** that touches Prisma and the domain together.
- **Crop modules:** `domain/crops/` exposes a `CropModule` interface
  (`id, growthStages, nutritionalParameters, salinityResponse,
  recommendationRules`). v1 ships exactly one implementation: `date-palm`.
  The engine takes a `CropModule` as a parameter — it never hardcodes palm
  assumptions. Future crops = new module + new reference data, no engine rewrite.

## 3. Repository layout (Phase 3 target — not created in Phase 2)

```
src/
  app/[locale]/...        pages (dashboard, farms, labs, plans, reports)
  app/api/v1/...          REST route handlers (doc 03)
  components/             shared UI (forms, charts, RTL-safe layout)
  domain/                 pure engine + crops/date-palm + units
  services/               application use-cases
  lib/                    auth, db client, i18n, pdf, logging
  locales/ar.json, en.json (+ fr.json reserved, not shipped in UI)
prisma/schema.prisma, prisma/migrations/
docs/                     this specification set
uploads/                  lab attachments (outside public/, git-ignored)
.env.local                secrets (git-ignored; .env.example committed)
```

## 4. Key technical decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| IDs | Text UUID/CUID generated app-side | Portable SQLite→PostgreSQL, no auto-increment dialect issues |
| Measurements | Nullable `Float` + per-field status enum | Missing stays missing; portable types (doc 02) |
| Lab values | Store *reported* value/unit **and** *normalized* value/unit | Raw lab fidelity + comparable SI values |
| Money/percent | `Float` for nutrient % (0–100 validated) | SQLite-friendly; PG migration to `Decimal` noted as future option |
| Dates | UTC ISO timestamps; lab/operation dates as `Date` (date-only) | Avoid TZ drift on sampling dates |
| Engine versioning | `engineVersion` + `ruleSetVersion` stamped on every plan | Reproducibility of historical recommendations |
| Attachments | Local filesystem under `uploads/`, DB stores metadata only | Zero external cost; portable to object storage later |
| PDF | Server-side HTML→PDF decision deferred to Phase-3 spike (Arabic shaping) | See doc 04 §Reports; criterion: correct Arabic glyphs + RTL |
| Logging | Structured server logs, no lab/personal data in logs | Local-first privacy |

## 5. Environments

- **Local (now):** Node 24 LTS, SQLite file, `.env.local`. Runs on the
  Pentium N4200 / 7.8 GB machine: one runtime, no Docker, no DB server.
- **Future server:** swap `DATABASE_URL` to PostgreSQL, run migrations,
  serve the same Next.js build behind HTTPS. No code changes by design.

## 6. Non-functional requirements

- Responsive, mobile-first forms usable by farmers with limited technical skill.
- All numeric input validated server-side (range + unit + status consistency).
- Every plan reproducible from: input snapshot + rule versions + references.
- Unit tests must pass for conversions and engine rules before UI exposes them.
