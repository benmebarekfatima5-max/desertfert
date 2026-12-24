# 07 — Recommendation Engine Design

Transparent, deterministic, rule-based. No machine learning (insufficient
reliable field data; master prompt rule 7). **The engine contains no agronomic
constants:** thresholds, requirements and timing live in the database as
versioned, referenced rules (docs 02/05). With an empty rule registry the
engine correctly produces only a preliminary, explanation-only plan.

## 1. Pipeline

```
PlanRequest { plot snapshot, soilAnalysis?, waterAnalysis?,
              growthStage?, expectedYield?, cropModule }
        │
  1. Validate snapshot      units, ranges, status consistency (doc 08)
  2. Completeness check     measured / estimated / missing per parameter
  3. Salinity evaluation    soil ECe · water ECw · Na/Cl hazards · SAR (if computable)
  4. Deficiency screening   soil values vs verified interpretation rules only
  5. Requirement estimation ONLY if verified NutrientRequirement rows apply
  6. Salinity gate          if salinity is flagged limiting → requirements are
                            flagged, doses are NOT increased to compensate
  7. Product conversion     verified fertilizers only (doc 06, doc 08 formulas)
  8. Schedule assembly      timing/frequency from rules + user-entered stage dates
  9. Explanation assembly   every line: reason, rule IDs, references, confidence,
                            missing info, warnings  →  FertilizationPlan snapshot
```

## 2. Stage specifications

**1–2. Validation & completeness.** Critical parameters (soil: ECe, pH;
water: ECw, pH — final criticality list is an agronomist decision recorded in
Phase 3, not assumed here) missing ⇒ plan is `PRELIMINARY`, confidence `LOW`,
and the missing list becomes explicit lab-analysis requests in the output.

**3. Salinity evaluation → flags, not prescriptions.** For each salinity-related
rule whose parameter is `MEASURED`, emit `FLAG/WARNING` lines with the measured
value, the rule's threshold range, applicability and reference. SAR is computed
only from measured Na/Ca/Mg (doc 08 §3) and labelled `COMPUTED`. The engine
**never** emits leaching fractions, gypsum rates, or extra fertilizer in
response to salinity; instead it emits a "requires professional agronomic
validation" warning and sets `requiresProfessionalValidation = true` whenever a
salinity FLAG is active. Fertilizer salt contribution: shown only as a rule-driven
warning if/when a verified rule exists — otherwise stated as "not assessed".

**4. Deficiency screening.** A nutrient is reported "potentially limiting" only
when a measured soil value falls outside a verified interpretation rule.
No rule ⇒ no statement (not even "probably fine").

**5–7. Requirements & conversions.** Requirement rows must match crop module,
(stage, cultivar if specified, basis, unit) and be `VERIFIED_*`/`EXPERT_RULE`
(`PROVISIONAL` caps confidence). Conversion per doc 08; quantity `NULL` when
no verified product declares the nutrient. Elemental↔oxide conversions are
explicit fields on every line (`nutrientForm`, `productDeclaredForm`).

**8. Schedule.** Timing/frequency strings come from rules and the user's
phenology dates; the engine splits a seasonal quantity only if a rule defines
the split (rule-driven `splitCount`/`timingNote`). No invented dates or splits.

**9. Confidence (engineering definition, agronomist-confirmable).**
- `HIGH`: all critical params `MEASURED`, all used rules/products verified, no active salinity FLAG.
- `MEDIUM`: no critical missing, but some `ESTIMATED` inputs or `PROVISIONAL` rules/products in play.
- `LOW`: any critical `MISSING`, or salinity FLAG active, or requirement unverified.
This is a *data-quality* scale, displayed with its reasons — never a bare %.

## 3. Output contract (per recommendation line)

`nutrient + form · fertilizer (verified) or none · quantity + unit or NULL ·
method · timing · frequency · reason (ar/en) · rule IDs · reference IDs ·
confidence (+ reasons) · missingInfo[] · warnings[]`
Plan-level: `inputSnapshot, engineVersion, ruleSetVersion, completeness,
requiresProfessionalValidation`, linked analysis IDs. Plans are immutable;
regeneration creates a new plan with `supersedesPlanId`.

## 4. Failure behaviour (tested, doc 08 §4)

| Condition | Engine behaviour |
|-----------|------------------|
| No soil/water analysis | Preliminary plan listing requested analyses; no quantities |
| EC measured, pH missing | Salinity FLAG evaluated; pH-dependent rules skipped, listed as missing |
| Requirement exists, no verified product | Requirement shown, quantity `NULL`, "no verified product" warning |
| Unverified rule/product in DB | Ignored by engine (as if absent) |
| Salinity FLAG active | Quantities (if any) carry validation warning; no compensating increase |

## 5. Versioning & audit

`engineVersion` (semver of `domain/`), `ruleSetVersion` (max rule version/hash
of the rule set used). Any past plan can be re-derived and diffed. Rule changes
require admin verification (doc 05) and automatically raise `ruleSetVersion`.
