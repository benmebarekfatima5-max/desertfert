# 04 — User Journeys and Module Specifications

Personas: **Farmer** (primary, mobile, Arabic-first), **Agricultural technician**
(works from good lab data, needs traceability), **Administrator** (verifies
fertilizers/references/rules). Design: desert palette (sand beige, palm green,
earth brown, white), minimal animation, large touch targets, plain-language
labels with scientific terms underneath.

## Module A — Farmer profile
Register (name, location, farm name, phone/email, preferred language ar/en,
farm size) → lands on dashboard. Language switch toggles full RTL↔LTR (doc 10).
Acceptance: profile editable; language persists per user.

## Module B — Farm & palm management
Journey: *Create farm → Add plot* (name, location, area, palm count, cultivar
from verified list or "other — pending", age categories, density, irrigation
system/frequency, soil type, production status) *→ Register palm groups*
(label, count, age category) and optionally individual palms.
Acceptance: a plot can exist with unknowns marked `UNKNOWN/MISSING` — the UI
never forces invented values to complete the form.

## Module C — Soil & water analysis
Journey: *Plot → New soil analysis* → sampling date, lab, depth; each parameter
has value + unit + status (Measured/Estimated/Missing toggle); out-of-range
input is rejected with a localized explanation (ranges are *validation* ranges
for sanity, e.g. pH 0–14 — not agronomic thresholds). Attach lab PDF/photo.
History view compares analyses by date (table + chart per parameter).
Acceptance: saving with all-missing parameters is allowed and visibly labelled
"preliminary profile"; charts only plot measured/estimated points, gaps shown.

## Module D — Palm nutritional profile (knowledge display)
Journey: *Plot → Nutrition profile* shows, per growth stage (vegetative,
flowering, fruit set, fruit development, ripening, harvest/post-harvest), the
reference requirements **that exist in the database with sources**, each tagged
`VERIFIED_PUBLISHED | LOCALLY_VALIDATED | EXPERT_RULE | PROVISIONAL`.
Where no verified data exists the page says so explicitly — empty states are
an honest feature, not a bug.
Acceptance: every displayed number links to its ScientificReference.

## Module E — Fertilization plan (engine output)
Journey: *Plot → Generate plan* → engine pre-check screen lists exactly which
critical inputs are measured/missing → plan page lists per recommendation:
nutrient, product (verified only), quantity + unit, method, timing, frequency,
reason (localized explanation), confidence, missing info, warnings.
`requiresProfessionalValidation` plans show a prominent banner and cannot be
"confirmed" without acknowledging it. Farmer records executed operations.
Acceptance: no quantity is ever rendered without its unit, rule and reference;
salinity-flagged plans carry the salinity explanation block (doc 07).

## Dashboard
Farmer-scoped: total farms, plots, palms; latest soil & water analysis dates
+ completeness; salinity status (from latest plan's flags, or "not assessed —
insufficient data"); potential nutrient limitations (flagged only); upcoming
operations from confirmed plans; recommendation history list. Empty states
guide the first-run setup in order A→B→C→E.

## Reports (PDF, ar/en)
Server-generated from the stored plan snapshot (never recomputed at print
time): farm/plot info, soil & water analyses with statuses, nutritional
profile, recommendations + schedule, scientific explanations, limitations and
warnings, engine/rule versions, references. Phase-3 spike decides the PDF
renderer against one criterion: **correct Arabic shaping/RTL** (headless
browser rendering is the likely choice despite weight; fallback: HTML-print
optimised page). Bilingual reports use the selected locale fully, scientific
units always LTR-isolated.

## Admin journeys
Add fertilizer → set `UNVERIFIED` → verify against source document (upload or
citation) → `VERIFIED` (only verified products are engine-usable).
Add reference/rule/requirement → same verification workflow; rules carry
applicability + version + validity dates. All admin actions audit-logged.
