# Phase 3c Audit Report — Soil & Water Laboratory Analyses

Date: 2026-12-24
Scope: Phase 3c code as found in `src/services/lab.service.ts`,
`src/domain/units.ts`, `src/lib/validation.ts`, `prisma/schema.prisma`,
migrations, route handlers, and `src/services/lab.service.test.ts`.

Method: direct code inspection, migration inspection, and execution of the
existing tests (`npm test`: 4 files, 48 tests passed before any Phase 3d
change). No scientific data was modified.

Classification: **PASS**, **WARNING**, **CRITICAL**. No CRITICAL finding was
found.

## Summary

| # | Area | Result |
|---|------|--------|
| 1 | SAR formula and units | PASS |
| 2 | Soil SAR extract basis | WARNING |
| 3 | EC vs ECe separation | PASS |
| 4 | Derived ECe documentation | PASS |
| 5 | Default EC unit when omitted | WARNING |
| 6 | Missing values never become zero | PASS |
| 7 | Corrections preserve the original | PASS |
| 8 | Comparison guards | PASS (with two minor warnings) |
| 9 | Ownership and access control | PASS |
| 10 | Attachment storage and upload checks | PASS |
| 11 | Attachment read on inactive farm/plot | WARNING |
| 12 | Login and upload rate limiting | WARNING (planned Phase 4) |

## 1. SAR calculation — PASS

- Formula: `computeSarMmolc` in `src/domain/units.ts` computes
  `Na / sqrt((Ca + Mg) / 2)` with all inputs in mmolc/L. Test C10 passes
  (`Na=10, Ca=4, Mg=2` → `5.773502691896258`).
- Equivalent weights: Na 22.99, Ca 20.04, Mg 12.15 (mg/meq) are defined once
  in `domain/units.ts`. `ionToMmolc` converts only when the recorded unit is
  `mg/L` (divides by the equivalent weight), `meq/L`, or `mmolc/L` (value is
  used as-is). `mmol/L`, `ppm`, `mg/kg` and missing units return `null`, so
  the value is never guessed (test C11).
- Presence check: SAR is computed only when Na, Ca and Mg all have a value and
  are not `MISSING`. If an ion is missing, `sarInputsJson` records
  `NOT_COMPUTED` with reason `MISSING_ION`; if units are incompatible, reason
  `INCOMPATIBLE_UNITS`; if the divisor is zero, `ZERO_DIVISOR`.
- Provenance: `sarSource` is `LAB`, `COMPUTED`, or `null`. A laboratory SAR
  and a computed SAR are never averaged. `sarFormulaVersion = "SARv1"` is
  stored for computed values; the input snapshot (`sarInputsJson`) stores each
  ion value, reported unit, status and mmolc/L value. Lab-reported SAR is
  stored with `sarSource = LAB`, `sarFormulaVersion = null`.
- Status: computed SAR is `MEASURED` only when all three ions are `MEASURED`;
  otherwise `ESTIMATED`.

## 2. Soil SAR extract basis — WARNING

Soil sodium, calcium and magnesium can be recorded in `mg/kg`, `ppm`,
`meq/100g`, `mg/L`, `meq/L`, `mmol/L` or `mmolc/L`. For soil SAR, the code
converts only solution-type units (`mg/L`, `meq/L`, `mmolc/L`). `mg/kg`,
`ppm`, `meq/100g` and `mmol/L` are refused. This correctly avoids confusing
soil mass concentrations with solution concentrations.

Limitation: for soil, a `mg/L` ion value is a soil-water extract
concentration. The extract method and ratio are copied into `sarInputsJson`
as context when the user enters them, but they are not required. A `mg/L`
ion value entered without an extraction ratio could therefore be interpreted
too broadly. The code applies no hidden conversion to saturated-paste or
1:5 basis, so no value is invented; the risk is limited to interpretation.

Recommendation: add an explicit extract-basis field for soil ions in a later
phase. It is not required for v1 correctness of the formula, and the current
behaviour was not changed by this audit.

## 3. EC and ECe separation — PASS

- `SoilAnalysis` stores `ecValue`/`ecStatus`/`ecUnit`/`ecMethod`/`extractionRatio`
  separately from `ecE`/`ecEStatus`/`ecEUnit`/`ecESource`/`ecEDerivationNote`.
  `WaterAnalysis` stores `ecW`/`ecWStatus`/`ecWUnit`. There is no shared
  field and no code path substitutes one for the other.
- Extraction method (saturated paste, 1:1, 1:2, 1:5, other, unknown) and the
  extraction ratio text as stated by the lab are stored on the soil record.
- No universal EC → ECe conversion factor exists in the codebase. A value
  with `ecESource = DERIVED_FROM_EC` is rejected unless both the value and a
  derivation note are present (`ECE_DERIVATION_NOTE_REQUIRED`). The derivation
  is stored as ESTIMATED (when the user sets that status) and labelled.
- `1 dS/m = 1 mS/cm` is used only as a numeric identity in comparison
  normalisation; no EC ↔ TDS/ppm conversion is performed.

## 4. Laboratory data integrity — PASS

- `pairStatus` enforces: value absent ⇔ status `MISSING`; value present with
  status `MISSING` or a value-less field with `MEASURED` is rejected with
  `STATUS_VALUE_MISMATCH`. Missing values are stored as `NULL`, never as 0.
- Analytical methods: `ecMethod`, `phMethod`, `nitrogenMethod`,
  `phosphorusMethod`, `potassiumMethod`, `ecESource` and `ecESource` are stored
  where provided. Sample date, lab name and report reference are stored.
- Sampling dates are stored as UTC date-only values; implausible future dates
  are rejected (`INVALID_DATE`).
- Corrections: `correctSoilAnalysis` / `correctWaterAnalysis` insert a new row
  with `supersedesId` pointing to the old row. The original row is not
  modified. Correcting an already superseded row is rejected with 409
  `ALREADY_SUPERSEDED`, so no branching chains exist.
- Comparison: rows are marked non-comparable with a reason when a value is
  missing, when units are incompatible, or when methods differ. EC uses the
  combined key `ecMethod|extractionRatio`; pH uses `phMethod`; SAR compares
  `sarSource` (so `LAB` vs `COMPUTED` is refused).

### Warnings found in comparison logic

- **W1 — EC unknown-method detection.** `isUnknownMethod` compares the whole
  combined string (`ecMethod|extractionRatio`) to `"unknown"`. A record with
  `ecMethod = UNKNOWN` produces `"unknown|1:5"`, which is treated as a known
  method name. Two such records with the same ratio are compared as
  comparable; with different ratios they are flagged `DIFFERENT_METHOD`.
  This is conservative for different ratios but does not label the
  comparison as method-unknown when both sides say `UNKNOWN` with the same
  ratio. Not changed: the current behaviour never hides a difference and the
  test suite covers the main case.
- **W2 — ECe source granularity.** ECe comparison treats `ecESource`
  (`MEASURED` vs `DERIVED_FROM_EC`) as the method. Two derived values with
  different derivation notes are treated as the same method. Not changed:
  the derivation note is free text and no structured factor is stored.
- **W3 — SAR computed from ASSUMED ions.** When an ion is `ASSUMED`, computed
  SAR status is `ESTIMATED` (same as for `ESTIMATED` inputs); the assumed
  label remains on the ion row itself. Acceptable; the plan engine must read
  the per-ion statuses.

## 5. Security and ownership — PASS

- Every soil/water read and write calls `getOwnedPlot` or checks
  `plot.farm.ownerId === userId`. Cross-user access returns 404, not 403, so
  record existence is not leaked. Tests cover cross-user list, get and create
  for soil and water.
- Attachments: stored under `uploads/<userId>/<uuid>.<ext>` (outside
  `public/`, git-ignored). Read and delete check the owning farm through the
  analysis relation. Files are served through `/api/v1/attachments/[id]` only,
  with `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`,
  and a sanitised `Content-Disposition`.
- Upload validation: empty file rejected; size limited to 10 MB in both the
  route and the service; magic bytes are sniffed (PDF, PNG, JPEG, WebP) and
  must match the file extension; the stored extension is canonical, not the
  user-supplied one. Path traversal is blocked by a prefix check
  (`insideUploads`).
- Route handlers require an authenticated session (`requireUser`).

### Warnings

- **W4 — Attachment read after farm/plot deactivation.**
  `getOwnedAttachment` checks ownership only. An owner can still download
  attachments of an analysis whose farm or plot was deactivated, while
  `getSoilAnalysis`/`getWaterAnalysis` refuse the same analysis. Impact is
  low (owner-only data, deactivation is a soft delete). No change made.
- **W5 — No login or upload rate limiting.** Documented in `docs/09` as a
  Phase 4 item. Nothing in Phase 3c worsens this.
- **W6 — Default EC/ECe unit when omitted.** If a value is stored without a
  unit, the service records `dS/m`. The allowed units are only `dS/m` and
  `mS/cm`, which are numerically identical, so no distortion occurs. The
  reported unit is still stored when supplied. Accepted as safe.

## Critical issues

None found. No Phase 3c code or data was changed by this audit.

## Verification of existing data

Existing SQLite migrations (`20261224081731_init`,
`20261224082603_phase3b_farm_management`,
`20261224082622_phase3b_palm_group_notes`,
`20261224083937_phase3c_lab_analyses`,
`20261224084023_phase3c_soil_sar_provenance`,
`20261224085906_phase3d_knowledge_base`,
`20261224090239_phase3d_fertilizer_notes`) are applied; `prisma migrate status`
reports the schema is up to date. Phase 3d used additive migrations only.
