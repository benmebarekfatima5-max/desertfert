# 05 — Scientific Data Requirements

**Current state: zero agronomic values are approved for v1 use.** This document
defines *what data must be sourced, in what form*, before the engine may use it.
It deliberately contains no doses, thresholds, or citations.

## 1. Verification states (every reference, requirement, rule, fertilizer)

| State | Meaning | Engine may use it? |
|-------|---------|--------------------|
| `UNVERIFIED` | Entered, not yet checked against a source | **No** — display only, flagged |
| `VERIFIED_PUBLISHED` | Traced to peer-reviewed / FAO / ICARDA / institutional source, applicability recorded | Yes |
| `LOCALLY_VALIDATED` | Verified published + validated for Algerian Saharan conditions by a named expert/institution | Yes |
| `EXPERT_RULE` | Defined by a named agronomist, rationale recorded | Yes, with validation flag |
| `PROVISIONAL` | Working rule pending validation | Yes, but forces `confidence ≤ LOW` and a warning |
| `REJECTED/SUPERSEDED` | Withdrawn by an administrator | No (history retained) |

## 2. Reference registry fields (per ScientificReference)

Full citation, authors, year, publisher/journal, DOI/URL or document identifier,
source type (priority order: peer-reviewed → FAO → ICARDA → Algerian research
institutions → official fertilizer technical documentation), language,
applicability notes (region, soil, cultivar, stage), limitations, entered-by,
verified-by + date. **A reference row without a retrievable source is not
created** — "invented citations" are a release-blocking defect.

## 3. Data items to source before Phase-3 engine rules go live

Each item below is a *data acquisition task*, not a value in this document:

1. **Date palm nutritional requirements** by growth stage and age class —
   nutrient, amount, basis (per palm / per ha), unit, yield context, source.
   → populates `NutrientRequirement`.
2. **Sufficiency / interpretation ranges** for soil parameters (ECe, pH,
   organic matter, N, P, K, Ca, Mg, Na, Cl) and water parameters (ECw, pH,
   Na, Ca, Mg, Cl, HCO3, SAR) → populates `RecommendationRule` (FLAG/INFO actions).
3. **Salinity response** of date palm (soil ECe and water ECw interpretation,
   Na/Cl hazard interpretation, interaction with texture/drainage) → rules with
   applicability conditions; outputs are flags/warnings, never auto-doses.
4. **Phenology → operation timing windows** (which operations belong to which
   stages) → timing text/counts in plans; no invented calendar dates.
5. **Fertilizer products** actually sold/used in target regions → doc 06 workflow.
6. **Local validation**: named Algerian agronomist/institution review path for
   promoting `VERIFIED_PUBLISHED` → `LOCALLY_VALIDATED`. Until then, plans
   generated for Algerian plots carry that limitation explicitly.

## 4. Units and validation (engineering rules — safe to fix now)

- ECe/ECw: `dS/m` (note: 1 dS/m = 1 mS/cm; no ppm/TDS conversion without a
  lab-stated factor — conversion factor is itself recorded data, never assumed).
- pH: unitless, sanity range 0–14. Organic matter: %. Ions (Ca, Mg, Na, Cl,
  HCO3): stored as reported (mg/L or meq/L) **and** normalized; the reported
  unit is part of the record. SAR concentrations must be mmolc/L (= meq/L).
- Soil P/K: record exactly what the lab reports (elemental or oxide form,
  method in notes); conversion to the other form happens only via doc-08
  formulas and records both values.
- Sanity ranges reject impossible input (negatives, pH > 14, nutrient % > 100).
  Sanity ranges are **not** agronomic thresholds and are labelled as such in UI.

## 5. Missing-data policy (binding on engine + UI + AI)

- Critical-but-missing (e.g. ECe, ECw, pH) ⇒ preliminary plan, `confidence = LOW`,
  explicit "request laboratory analysis" items, salinity section reads
  "not assessed".
- `ESTIMATED/ASSUMED` values are labelled wherever shown and lower confidence.
- No code path may substitute a default, average, or "typical" value silently.
  Test suite includes a missing-data test per engine stage (doc 08 §4).

## 6. Field-validation mechanism (future, designed now)

Plan snapshots + recorded operations + later lab analyses form a longitudinal
dataset per plot. A future validation workflow can compare recommended vs.
applied vs. measured outcomes — stored now, analysed only when real data
exists (no ML in v1, per master prompt rule 7).
