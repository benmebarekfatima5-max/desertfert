# 06 — Fertilizer Database Structure

## 1. Principles

- **No invented products or compositions.** The shipped database starts empty;
  rows appear only through the verification workflow in §3.
- **Unknown ≠ 0.** A nutrient % the label does not state is `NULL`
  ("not declared"), which the engine treats as *unavailable from this product*,
  never as zero content and never as a reason to guess.
- **User-entered ≠ verified.** Farmer-entered products (if ever allowed) stay
  `UNVERIFIED` and are engine-invisible until an admin verifies them.

## 2. Record structure (`Fertilizer`)

| Field | Type | Notes |
|-------|------|-------|
| `commercialName` | string, required | As printed on the product label |
| `manufacturer` | string? | As declared |
| `category` | enum: `STRAIGHT_N`, `STRAIGHT_P`, `STRAIGHT_K`, `COMPOUND_NPK`, `ORGANIC`, `OTHER` | Descriptive only |
| `nPct, p2o5Pct, k2oPct` | float? 0–100 | **Oxide form for P/K**, elemental for N — exactly as labelled (doc 08) |
| `caPct, mgPct, sPct` | float? 0–100 | As labelled (state elemental/oxide as labelled in `compositionNote`) |
| `micronutrientsNote` | text? | Free text transcription of label declarations |
| `compositionNote` | text? | e.g. "label declares P as P2O5" — provenance of forms |
| `solubility` | text? | As declared |
| `applicationMethod` | enum/text | Soil-applied, fertigation-suitable-if-declared, foliar-if-declared — **only what the label/source states** |
| `sourceDocument` | text + optional attachment ref | Label photo/scan or official technical sheet |
| `verificationStatus` | `UNVERIFIED | VERIFIED | REJECTED` (see §3) | Default `UNVERIFIED` |
| `verifiedById, verifiedAt` | | Audit trail |

Validation: each % in [0, 100]; sum of declared macronutrient percentages
must not exceed 100 (sanity check that catches transcription/form errors,
e.g. elemental-vs-oxide confusion).

## 3. Verification workflow

```
(any authenticated user / admin) ──create──▶ UNVERIFIED
UNVERIFIED ──admin checks label/source, fixes transcription──▶ VERIFIED
UNVERIFIED ──admin rejects with reason──▶ REJECTED (retained for audit)
VERIFIED ──label/reformulation evidence──▶ new version row (old SUPERSEDED, plans keep their snapshot)
```
Only `VERIFIED` rows are selectable by the engine. Verification requires a
`sourceDocument`; the admin's identity/date are stored. Product changes never
mutate historical plans (plans snapshot product composition at generation).

## 4. Engine use

For a verified requirement (e.g. "X kg of nutrient form Y per palm") and a
verified product declaring that nutrient form at `p%`, product quantity =
`required / (p/100)` (doc 08). If the product does not declare the needed
nutrient, or the requirement is unverified/missing, the engine emits **no
quantity** — it explains what is missing instead. Compound products are
handled by the same arithmetic per declared nutrient, with the additional
check (flagged to the user) that other declared nutrients will also be applied;
the engine does not silently "balance" blends in v1.
