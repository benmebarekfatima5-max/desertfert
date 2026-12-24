# 08 — Nutrient Conversion Formulas and Unit-Test Specification

All formulas below are stoichiometry/unit arithmetic — **not agronomic
recommendations**. They are the only numeric transformations the engine may
perform. Worked examples use synthetic test fixtures, clearly labelled; they
are not laboratory results, products, or doses.

## 1. Elemental ↔ oxide conversions (P, K)

Fertilizer declarations use oxides (P2O5, K2O); soil reports may use either.

Molar masses used: P = 30.973762, O = 15.999, K = 39.0983 (g/mol).

- M(P2O5) = 2(30.973762) + 5(15.999) = 141.942524
  - `P2O5 = P × 2.29133490468481`  (141.942524 / 61.947524)
  - `P = P2O5 × 0.436426817378561`
- M(K2O) = 2(39.0983) + 15.999 = 94.1956
  - `K2O = K × 1.2045996884775`  (94.1956 / 78.1966)
  - `K = K2O × 0.830151302183966`

Constants live once, in `domain/units.ts`, with the derivation in a comment.
Rounding: full precision internally; display rounding only at presentation
(3 significant decimals for concentrations, product quantities per §2 note).

## 2. Fertilizer product quantity

```
productQuantity = requiredNutrientAmount / nutrientFraction
nutrientFraction = declaredPct / 100        (same nutrient form!)

# Form alignment (mandatory before the division):
#  requirement expressed as P2O5, product declares P  → convert requirement
#  or product % to a common form using §1, record both forms on the output line.
#  N is elemental in both requirements and product declarations — no conversion.
```

Unit coherence is checked, not assumed: `kg nutrient / dimensionless fraction
= kg product`; per-palm ↔ per-ha conversion uses the plot's **recorded** palm
count/area (never a default density), and both figures are shown.

Practical rounding of a product quantity (e.g. to a weighable increment) is an
operational UI decision, applied only at display, always showing the exact
figure alongside. It never changes the nutrient accounting.

## 3. SAR (sodium adsorption ratio) — computed only, with provenance

```
SAR = [Na⁺] / sqrt( ([Ca²⁺] + [Mg²⁺]) / 2 )
all concentrations in mmolc/L  (= meq/L)
```
Rules: computed only when Na, Ca, Mg are all `MEASURED`/`ESTIMATED` in mmolc/L
(conversion from mg/L uses equivalent weights: Ca 20.04, Mg 12.15, Na 22.99 —
constants in `domain/units.ts`, unit must be recorded); result stored with
`sarSource = COMPUTED`, formula version, and input snapshot. If the lab
reports SAR directly, store it as `sarSource = LAB` — never average the two.
No SAR interpretation threshold exists until a verified rule is sourced (doc 05).

Also fixed here: `1 dS/m = 1 mS/cm` (identity, no EC→TDS/ppm conversion is
performed anywhere; such a factor would itself need to be recorded/lab-stated).

## 4. Unit-test specification (Phase 3, Vitest, `domain/` only)

Tolerance: `|actual − expected| ≤ 1e-9` relative for conversions.

| # | Test (synthetic fixtures only) | Expected |
|---|--------------------------------|----------|
| C1 | `pToP2o5(1)` | `2.29133490468481` |
| C2 | `p2o5ToP(2.29133490468481)` | `1` (round-trip) |
| C3 | `kToK2o(1)`, `k2oToK(1)` | `1.2045996884775`, `0.830151302183966` |
| C4 | Round-trips P→P2O5→P and K→K2O→K for 0, 0.001, 12.5, 100 | identity within tolerance |
| C5 | Invalid inputs: negative, NaN, Infinity → throws `ValidationError` | rejected |
| C6 | `productQuantity(req=10, pct=46)` *(abstract fixture)* | `21.7391304347826` |
| C7 | `productQuantity` with pct = 0 or NULL | throws / returns `NO_DECLARED_NUTRIENT` — never ∞, never 0 |
| C8 | Form mismatch: requirement in P, product declares P2O5 → engine converts first, line records both forms | correct common-form quantity |
| C9 | Per-ha ↔ per-palm using recorded plot palmCount/area; missing area → conversion refused with reason | exact, or explicit refusal |
| C10 | SAR from synthetic Na=10, Ca=4, Mg=2 mmolc/L → `10/sqrt(3)` | `5.773502691896258` |
| C11 | SAR with any of Na/Ca/Mg `MISSING` or in mg/L without recorded conversion → not computed, reason returned | not computed |
| E1 | Engine, empty rule registry → preliminary plan, zero quantities, missing-info list present | as specified |
| E2 | Engine, critical param `MISSING` (others measured) → `confidence=LOW`, preliminary banner data present | as specified |
| E3 | Engine, unverified rule/product fixtures → ignored | no quantity emitted |
| E4 | Engine, salinity FLAG fixture rule → `requiresProfessionalValidation=true`, no quantity increase vs. no-flag run | as specified |
| E5 | Engine determinism: same snapshot in → identical plan JSON out (except ids/timestamps) | diff-empty |

## 5. Explicitly not converted in v1

- Soil ppm ↔ kg/ha (needs sampling depth + bulk density + method — recorded
  lab data only; no hidden defaults).
- EC ↔ TDS/ppm (factor is water-specific; lab-stated factor or nothing).
- Organic matter ↔ organic carbon (method-specific; stored as reported).
Any future addition needs its formula, constants' source, and tests added to
this document first.
