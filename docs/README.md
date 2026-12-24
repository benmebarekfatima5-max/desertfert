# DesertFert 360 — Phase 2 Technical Specification

Status: **Phase 2 (documentation/design only). No application code.**
Approved decisions: TypeScript + Next.js (App Router), modular monolith,
domain logic independent of UI, SQLite locally via Prisma, PostgreSQL-ready
schema, local Windows development first, Node.js 24 LTS + Git, no Docker.

## Development environment (installed and verified in Phase 2)

- **Node.js v24.22.3 + npm 11.19.1** — installed from the official
  `nodejs.org` zip (SHA-256 verified against `SHASUMS256.txt`:
  `e612af99…c5f7d9f`) into
  `%LOCALAPPDATA%\Programs\nodejs-24.22.3\node-v24.22.3-win-x64` and added to
  the *User* PATH. The winget MSI route was cancelled at the administrator
  prompt (exit 1602), so the per-user portable install was used instead —
  same official binaries, no admin rights needed, fully removable.
- PowerShell on this machine runs with the `Restricted` execution policy, so
  the `npm.ps1`/`npx.ps1` shims are blocked; **`npm.cmd` / `npx.cmd` work** and
  are what Phase 3 scripts will use. The execution policy itself was not changed.
- **Git 2.56.1.windows.2** — installed from the official
  `github.com/git-for-windows` installer (SHA-256 verified:
  `4666c082…1f`), located at `C:\Program Files\Git\cmd\git.exe`, on PATH.
  The repository itself is intentionally **not** initialized yet; that is the
  first Phase-3 step after approval.

| # | Document | Contents |
|---|----------|----------|
| 01 | [Technical architecture](01-architecture.md) | System design, layers, crop-module abstraction |
| 02 | [Database](02-database.md) | ER diagram, schema, relationships, traceability |
| 03 | [API structure](03-api.md) | REST contract under `/api/v1` |
| 04 | [User journeys & modules](04-user-journeys-and-modules.md) | Modules A–E, dashboard, reports |
| 05 | [Scientific data requirements](05-scientific-data-requirements.md) | Reference registry, verification states |
| 06 | [Fertilizer database](06-fertilizer-database.md) | Product structure, verification workflow |
| 07 | [Recommendation engine](07-recommendation-engine.md) | Salinity-aware pipeline, explainability |
| 08 | [Nutrient conversions & tests](08-nutrient-conversions-and-tests.md) | Formulas, unit-test specification |
| 09 | [Security & authentication](09-security-and-auth.md) | Auth, authorization, data protection |
| 10 | [i18n / RTL](10-i18n-rtl.md) | Arabic RTL, English LTR, French-ready |
| 11 | [Roadmap](11-roadmap.md) | Realistic phased plan with exit criteria |

## Non-negotiable scientific rules (from the approved master prompt)

1. No invented fertilizer doses, salinity thresholds, nutritional requirements,
   fertilizer compositions, or scientific references anywhere in v1.
2. Every agronomic value that enters the system carries: source reference,
   applicability range, units, limitations, and verification status.
3. Laboratory values are nullable. Missing ≠ 0 ≠ default. Each value is tagged
   `MEASURED | ESTIMATED | MISSING | ASSUMED`.
4. Elemental nutrients (P, K) and oxide forms (P2O5, K2O) are never conflated;
   all conversions are mathematically defined and unit-tested (doc 08).
5. The engine never auto-prescribes leaching, gypsum, or extra fertilizer to
   "overcome" salinity; such cases are flagged for professional validation.
6. Crop support is modular. `DatePalm` is the only active crop module in v1;
   no other crop interfaces or rules are built.
7. DesertFert AI (Phase 5) may only explain engine output and verified data.
   It may not fabricate results, diagnoses, citations, or doses.
