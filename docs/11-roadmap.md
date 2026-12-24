# 11 — Phased Implementation Roadmap

Estimates are effort ranges for one developer on the target machine, excluding
time spent sourcing/verifying scientific data (which is on the critical path
and owned jointly with the agronomist). Each phase ends with working, tested
software or it does not end.

| Phase | Scope | Exit criteria |
|-------|-------|---------------|
| **2 (done)** | This specification set; Node.js 24.22.3 and Git 2.56.1 installed & hash-verified (see README for locations/methods) | Specs 01–11 approved by project owner |
| **3a — Skeleton** | Next.js+TS scaffold, Prisma/SQLite, migrations, auth, profile+locale, env/logging setup, Vitest harness | Register/login works; `/ar` RTL shell renders; users table migrated |
| **3b — Farms & palms** | Module A/B CRUD, cultivars read-model (empty until verified), palm groups/individuals | Farmer can build farm→plot→palms; unknowns preserved |
| **3c — Labs** | Module C forms (soil/water), statuses, attachments, history/comparison + charts | Analyses saved/compared; missing-data states visible everywhere |
| **3d — Data admin** | Fertilizer + reference + requirement/rule admin with verification workflow (ships **empty**) | Admin can verify a product/rule end-to-end; nothing unverified is engine-visible |
| **3e — Domain engine** | `domain/units` + tests C1–C11 first (red→green), then salinity/deficiency pipeline + E1–E5 with *fixture* rules in tests only | All doc-08 tests pass; empty-registry behaviour proven |
| **3f — Plans** | Plan generation UI, explanations, confidence, confirm/supersede, operations recording | Preliminary plan flows with no lab data; traceability snapshot stored |
| **3g — Dashboard** | Farmer-scoped summary aggregates + first-run guidance | Dashboard matches stored data (no placeholders) |
| **3h — Reports** | PDF spike (Arabic shaping criterion) → plan PDF ar/en | Arabic PDF spot-check passes; snapshot-faithful |
| **4 — Testing & hardening** | Security suite (doc 09 §5), RTL passes, edge-case engine tests, backup/restore drill for SQLite | Security + RTL checklists green |
| **5 — DesertFert AI** | Assistant over stored plans/references only (doc 03 §4 contract), requires API key env var + explicit enable flag | AI answers cite plan/reference IDs; refuses dose/diagnosis requests |
| **6 — Docs & handover** | Install guide, user guide (ar/en), architecture/API/DB docs finalised, scientific-assumptions & limitations register, future-crop plan | Docs match shipped behaviour |

**Parallel track (starts in 3d, gates engine value):** sourcing verified
references, requirements, interpretation rules and fertilizer labels with a
qualified agronomist (doc 05 §3). The software is complete and honest with
zero data; it becomes *useful* exactly as fast as verified data arrives —
this is a deliberate consequence of the no-invention rule, not a delay tactic.

**Future (explicitly out of v1):** PostgreSQL production deployment, French
UI activation, technician plot-sharing, additional crop modules, field-
validation analytics. Each is an architecture-compatible follow-on, none
requires redesign.

**Status — Phase 3a complete and verified (2026-12-24):** git repo initialized
(all Phase 3a–3d work was committed and pushed later in one initial commit,
see "Repository status" below); Next.js 15 +
TypeScript scaffold; Prisma schema with all 20 Phase-2 entities and initial
migration `20261224081731_init` applied to local SQLite; auth (register/login/
logout/me) with bcrypt hashing and DB sessions; `/ar` RTL + `/en` LTR shell;
`domain/units` conversions with 10 passing unit tests; production build green;
live smoke test 10/10 (register, duplicate 409, wrong-password 401, authed
dashboard, logout) — smoke user removed afterwards.

**Status — Phase 3b complete and verified (2026-12-24):** farm/plot/cultivar/
palm/group management with ownership isolation (cross-user = 404), safe-deletion
409 guards, admin-only cultivar registry (ships empty — no cultivars invented),
real dashboard counts. Migrations `20261224082603_phase3b_farm_management` and
`20261224082622_phase3b_palm_group_notes` applied. Tests: 24/24 unit+service
(integration, isolated test DB) pass; production build passes; live smoke
17/17 pass.

**Status — Phase 3c complete and verified (2026-12-24):** soil & water lab
analyses with per-parameter value/unit/status/method, EC kept distinct from
ECe (method + extraction ratio; derived ECe requires a note), SAR computed
only from compatible ion units with provenance snapshot (LAB vs COMPUTED
distinguished), corrections as superseding historical rows, secure local
attachments (magic-byte validation, owner-only download), history + two-date
comparison flagging non-comparable units/methods. Migrations
`20261224083937_phase3c_lab_analyses`, `20261224084023_phase3c_soil_sar_provenance`.
Tests: 36/36 pass; build passes; live smoke 21/21 pass.

**Status — Phase 3d complete (2026-12-24):** admin-verified knowledge base
(fertilizers, scientific references, agronomic rules) shipped **empty** (no
seeded or fabricated records). Additive migrations
`20261224085906_phase3d_knowledge_base` (fertilizer basis/g/L/density,
reference topics/applicability, rule version/validity) and
`20261224090239_phase3d_fertilizer_notes`. Service-layer hardening added in
this pass: editing a verified fertilizer or reference returns it to
`UNVERIFIED`; every rule edit increments `ruleVersion` and resets approval;
admins can open deactivated records (farmers still get 404); rule approval
requires at least one approved supporting reference; all admin actions are
audit-logged. UI pages for fertilizer / reference / rule lists, details,
create and edit in Arabic RTL and English LTR, with search, filters,
verification badges (approved / provisional / rejected), empty states and
admin-only verification actions. First administrator is created by
registering in the app, then running `node scripts/promote-admin.mjs <email>`
(see docs/09). Phase 3c audit report: `docs/phase-3c-audit-report.md` (no
CRITICAL findings). Tests: 61/61 pass (services + domain + page-level ar/en
tests). Production build passes.

**Repository status (verified 2026-12-24):** branch `main`, single initial
commit `52c4452` ("Initial commit: DesertFert 360 Phase 3b, 3c and 3d") with
all Phase 3a–3d files, pushed to `origin`
(`https://github.com/benmebarekfatima5-max/desertfert.git`). Local `HEAD`,
`origin/main` and the remote `refs/heads/main` all point to `52c4452`; working
tree clean. Ignored files are not in the repo: `.env`, `.env.local`,
`prisma/dev.db`, `uploads/`.

**Not started:** Phase 3e (domain engine). Docs 07/08 were reviewed on
2026-12-24; implementation waits for explicit owner approval.
