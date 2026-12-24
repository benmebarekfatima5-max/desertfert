# Data Collection Sheet vs Database Schema Audit

**Date:** 2026-12-24
**Type:** Read-only audit. No application code, Prisma schema, migration or
database row was changed. Only this report was created.

---

## 1. Inspected files

**Data collection sheet**
- `docs/phase-3e-agronomist-data-request.md` — the only existing data
  collection sheet in the repository (Parts A–H).

**Schema and code**
- `prisma/schema.prisma` — all models: `Farm`, `Plot`, `CropModule`,
  `Cultivar`, `PalmGroup`, `DatePalm`, `SoilAnalysis`, `WaterAnalysis`,
  `LabAttachment`, `Fertilizer`, `ScientificReference`, `NutrientRequirement`,
  `RecommendationRule`, `RuleReference`, `FertilizationPlan`,
  `PlanRecommendation`, `FertilizationOperation`, `AuditLog`.
- `src/lib/validation.ts` — zod input schemas and allowed enum values.
- `src/services/lab.service.ts` — soil/water normalisation, status pairing,
  SAR resolution and provenance.
- `src/domain/units.ts` — supported unit conversions and SAR unit guard.
- Grep check for `palmCount` / `plantingDensity` across `src/`.

**Documentation**
- `docs/02-database.md` — entity descriptions and integrity rules.
- `docs/05-scientific-data-requirements.md` — verification states, required
  data items, unit rules, missing-data policy.
- `docs/06-fertilizer-database.md` — fertilizer record structure and
  verification workflow.
- `docs/07-recommendation-engine.md` and
  `docs/08-nutrient-conversions-and-tests.md` — engine inputs, outputs and
  formula/test rules.

---

## 2. What the existing sheet covers

The existing sheet (`docs/phase-3e-agronomist-data-request.md`) is a
**scientific knowledge request** for the agronomist. It has four sheets:

1. Scientific references (`ScientificReference`)
2. Nutrient requirements (`NutrientRequirement`)
3. Agronomic rules (`RecommendationRule` / `RuleReference`)
4. Fertilizer labels (`Fertilizer`)

It has **no sheet for** farm/plot identification, date palm or cultivar
records, soil laboratory analyses, or irrigation water laboratory analyses.
Those data are collected in the application (Phase 3b/3c forms and API) but
have no paper/Excel collection sheet that matches the database.

Therefore the audit has two parts:
- **Part A:** field mapping for the four sheets that exist in the document.
- **Part B:** required farm/palm/laboratory domains that are missing from the
  sheet but exist in the database.

---

## 3. Field mapping — Part A: fields in the existing sheet

### 3.1 Scientific references (`ScientificReference`)

| Collection sheet field | Database field | Data type / unit | Status | Issue |
|---|---|---|---|---|
| Temp ID | `id` (generated) | text (cuid) | NOT APPLICABLE | Temporary key only; not stored |
| Title | `title` | text, max 300 | MATCH | Optional in DB, marked Yes in sheet |
| Full citation | `citationText` | text, required, max 2000 | MATCH | Mandatory in DB |
| Authors | `authors` | text, max 500 | MATCH | Optional |
| Year | `year` | int 1800–2100 | MATCH | Optional |
| Publisher or journal | `publisherOrJournal` | text, max 300 | MATCH | Optional |
| DOI or URL | `doiOrUrl` | text, max 500 | MATCH | DB allows empty; sheet requires a retrievable source for verification |
| Source type | `sourceType` | enum: `PEER_REVIEWED`, `UNIVERSITY`, `FAO`, `ICARDA`, `INSTITUTION`, `MANUFACTURER_DOC`, `EXPERT`, `BOOK` | MATCH | Default `INSTITUTION` |
| Language | `language` | text, max 60 | MATCH | Optional |
| Crop relevance | `cropRelevance` | text, max 200 | MATCH | Optional |
| Geographic relevance | `geoRelevance` | text, max 300 | MATCH | Optional |
| Topics | `topics` | text, max 500 | MATCH | Free text; no controlled list |
| Applicability note | `applicabilityNote` | text, max 1000 | MATCH | Optional |
| Limitations note | `limitationsNote` | text, max 1000 | MATCH | Optional |
| Notes | `notes` | text, max 1000 | MATCH | Optional |
| Proposed verification status | `verificationStatus` | enum: `UNVERIFIED`, `VERIFIED_PUBLISHED`, `LOCALLY_VALIDATED`, `PROVISIONAL`, `REJECTED` | MATCH | Default `UNVERIFIED` |
| Local validator (name / institution) | — | — | MISSING FROM DATABASE | No `verifiedBy`/`verifiedAt` columns on `ScientificReference` (unlike `Fertilizer`). Only `AuditLog` may record the admin. Reference approval has no stored validator identity |

### 3.2 Nutrient requirements (`NutrientRequirement`)

| Collection sheet field | Database field | Data type / unit | Status | Issue |
|---|---|---|---|---|
| Temp ID | `id` (generated) | text | NOT APPLICABLE | Temporary key only |
| Crop module code | `cropModuleId` (via `CropModule.code`) | FK text | MATCH | Must reference an existing `CropModule` |
| Cultivar | `cultivarId` | FK text, nullable | MATCH | Sheet accepts name or temp ID; DB needs the cultivar record |
| Growth stage | `growthStage` | text, required | AMBIGUOUS | Free text in DB; agreed vocabulary is still open |
| Nutrient | `nutrient` | text, required | MATCH | DB has no enum; sheet lists `N, P, P2O5, K, K2O, CA, MG, S` |
| Minimum value | `minValue` | float, nullable | MATCH | Sheet marks minimum as required; DB allows null |
| Maximum value | `maxValue` | float, nullable | MATCH | Engine refuses a range (`min != max`) |
| Unit | `unit` | text, required | AMBIGUOUS | Free text; no allowed-unit list in DB. Engine uppercases it into the output unit code |
| Basis | `basis` | text, required | AMBIGUOUS | Free text in DB. Sheet allows "another basis"; engine supports only `PER_PALM` and `PER_HA` and refuses others |
| Expected yield context | `expectedYieldContext` | text, nullable | MATCH | DB text; not numerically compared by the engine |
| Reference temp ID | `referenceId` | FK text, required | MATCH | Must exist in references |
| Applicability note | `applicabilityNote` | text, nullable | MATCH | Optional |
| Proposed verification status | `verificationStatus` | text, default `UNVERIFIED` | MATCH | No enum check in DB; engine allows verified states |

### 3.3 Agronomic rules (`RecommendationRule`, `RuleReference`)

| Collection sheet field | Database field | Data type / unit | Status | Issue |
|---|---|---|---|---|
| Temp ID | `id` (generated) | text | NOT APPLICABLE | Temporary key only |
| Rule code | `code` | text, unique, required | MATCH | Unique constraint |
| Title (Arabic) | `titleAr` | text, max 200 | MATCH | Optional |
| Title (English) | `titleEn` | text, max 200 | MATCH | Sheet marks required; DB optional |
| Description | `description` | text, max 2000 | MATCH | Sheet marks required; DB optional |
| Crop module code | `cropModuleId` | FK text, required | MATCH | Required |
| Nutrient (if any) | `nutrient` | text, max 40, nullable | MATCH | Free text; sheet lists the nutrient forms |
| Growth stage (if any) | `growthStage` | text, max 120, nullable | AMBIGUOUS | Free text; vocabulary open |
| Measured parameter | `parameter` | text, required, max 80 | AMBIGUOUS | Free text; no agreed parameter vocabulary yet. Engine currently maps `SOIL_*` / `WATER_*` keys |
| Medium | — | — | MISSING FROM DATABASE | No `medium` column. The soil/water distinction must be carried inside `parameter`; a separate value in the sheet cannot be stored |
| Operator | `operator` | enum: `LT`, `LTE`, `GT`, `GTE`, `BETWEEN` | MATCH | Required |
| Threshold minimum | `thresholdMin` | float, nullable | MATCH | DB nullable; needed for all operators except no case |
| Threshold maximum | `thresholdMax` | float, nullable | MATCH | Needed only for `BETWEEN` |
| Unit | `unit` | text, required, max 40 | AMBIGUOUS | Free text; must equal the lab value unit string for the engine to match |
| Action type | `actionType` | enum: `FLAG`, `INFO`, `REQUIREMENT`, `PRODUCT`, `WARNING` | MATCH | `REQUIREMENT` / `PRODUCT` rules are not used for amounts in Phase 3e scope |
| Applicability conditions (plain text) | `conditionsNote` | text, max 2000 | MATCH | Free text |
| Structured conditions | `conditionJson` | text, nullable | AMBIGUOUS | No agreed structure. Engine refuses rules with non-empty `conditionJson` (`RULE_CONDITION_UNSUPPORTED`) |
| Limitations | `limitationsNote` | text, max 2000 | MATCH | Optional |
| Input variables note | `inputVariablesJson` | text, max 2000 | MATCH | Text, not validated JSON |
| Valid from | `validFrom` | date `YYYY-MM-DD` | MATCH | Optional |
| Valid to | `validTo` | date `YYYY-MM-DD` | MATCH | Optional |
| Proposed verification status | `verificationStatus` | enum, default `UNVERIFIED` | MATCH | Approval resets when rule is edited |
| Rationale / notes | — | — | AMBIGUOUS | No dedicated rationale or notes column. Only `description`, `conditionsNote`, `limitationsNote`, `inputVariablesJson` exist |
| Rule version | `ruleVersion` | int, default 1 | MATCH | System-managed; increments on edit |
| Rule temp ID (RuleReference) | `ruleId` | FK text | MATCH | Links to rule |
| Reference temp ID (RuleReference) | `referenceId` | FK text | MATCH | Rule approval requires ≥1 approved supporting reference |
| Relevance note (RuleReference) | `relevanceNote` | text, nullable | MATCH | Optional |

### 3.4 Fertilizer labels (`Fertilizer`)

| Collection sheet field | Database field | Data type / unit | Status | Issue |
|---|---|---|---|---|
| Temp ID | `id` (generated) | text | NOT APPLICABLE | Temporary key only |
| Commercial name | `commercialName` | text, required, max 200 | MATCH | Mandatory |
| Manufacturer / brand | `manufacturer` | text, max 200 | MATCH | Optional |
| Category | `category` | enum: `STRAIGHT_N`, `STRAIGHT_P`, `STRAIGHT_K`, `COMPOUND_NPK`, `ORGANIC`, `OTHER` | MATCH | Default `OTHER` |
| N declared (%) | `nPct` | float 0–100, nullable | MATCH | Blank = not declared |
| P2O5 declared (%) | `p2o5Pct` | float 0–100, nullable | MATCH | Oxide form as labelled |
| K2O declared (%) | `k2oPct` | float 0–100, nullable | MATCH | Oxide form as labelled |
| Ca declared (%) | `caPct` | float 0–100, nullable | MATCH | Declared form goes to `nutrientForms` |
| Mg declared (%) | `mgPct` | float 0–100, nullable | MATCH | Declared form goes to `nutrientForms` |
| S declared (%) | `sPct` | float 0–100, nullable | MATCH | Declared form goes to `nutrientForms` |
| Declared nutrient forms | `nutrientForms` | text, max 500 | MATCH | Optional |
| Micronutrients (as declared) | `micronutrientsNote` | text, max 1000 | MATCH | Optional |
| Composition note | `compositionNote` | text, max 1000 | MATCH | Optional |
| Declared formulation | `formulation` | text, max 120 | MATCH | Optional |
| Physical form | `physicalForm` | enum: `SOLID`, `LIQUID`, `GRANULAR`, `POWDER`, `OTHER`, `UNKNOWN` | MATCH | Default `UNKNOWN` |
| Percentage basis | `percentageBasis` | enum: `MASS_PCT`, `MASS_VOLUME`, `UNKNOWN` | MATCH | Default `UNKNOWN`; engine refuses non-`MASS_PCT` for quantities |
| N (g/L) | `nGPerL` | float, nullable | MATCH | Not used for quantity arithmetic yet |
| P2O5 (g/L) | `p2o5GPerL` | float, nullable | MATCH | Not used for quantity arithmetic yet |
| K2O (g/L) | `k2oGPerL` | float, nullable | MATCH | Not used for quantity arithmetic yet |
| Density value | `densityValue` | float > 0, nullable | MATCH | Optional |
| Density unit | `densityUnit` | text, max 20 | MATCH | Optional |
| Solubility | `solubility` | text, max 200 | MATCH | Optional |
| Declared application method | `applicationMethod` | text, max 200 | MATCH | Optional |
| Source document | `sourceDocument` | text, max 500 | MATCH | Text reference only. No file field or attachment relation for labels |
| Notes | `notes` | text, max 1000 | MATCH | Optional |
| Proposed verification status | `verificationStatus` | enum: `UNVERIFIED`, `VERIFIED`, `REJECTED` | MATCH | Default `UNVERIFIED` |

---

## 4. Field mapping — Part B: required collections missing from the sheet

None of the fields below appear in the existing sheet. They exist in the
database and are collected by the app or API.

### 4.1 Farm and plot identification

| Collection sheet field | Database field | Data type / unit | Status | Issue |
|---|---|---|---|---|
| Farm name | `Farm.name` | text, required | MISSING FROM SHEET | No farm sheet |
| Description | `Farm.description` | text | MISSING FROM SHEET | |
| Location text | `Farm.location` | text | MISSING FROM SHEET | |
| Wilaya | `Farm.wilaya` | text | MISSING FROM SHEET | |
| Commune | `Farm.commune` | text | MISSING FROM SHEET | |
| Latitude | `Farm.geoLat` | float −90..90 | MISSING FROM SHEET | |
| Longitude | `Farm.geoLong` | float −180..180 | MISSING FROM SHEET | |
| Farm size | `Farm.sizeHa` | float, ha, > 0 | MISSING FROM SHEET | |
| Farm notes | `Farm.notes` | text | MISSING FROM SHEET | |
| Plot name | `Plot.name` | text, required | MISSING FROM SHEET | |
| Crop module | `Plot.cropModuleId` | FK, required | MISSING FROM SHEET | Date palm is the only active module |
| Plot location | `Plot.location` | text | MISSING FROM SHEET | |
| Plot notes | `Plot.notes` | text | MISSING FROM SHEET | |

### 4.2 Date palm and cultivar

| Collection sheet field | Database field | Data type / unit | Status | Issue |
|---|---|---|---|---|
| Cultivar name (Arabic / English) | `Cultivar.nameAr`, `Cultivar.nameEn` | text | MISSING FROM SHEET | No cultivar sheet |
| Scientific name | `Cultivar.scientificName` | text | MISSING FROM SHEET | |
| Local names | `Cultivar.localNames` | text | MISSING FROM SHEET | |
| Origin | `Cultivar.origin` | text | MISSING FROM SHEET | |
| Source note | `Cultivar.sourceNote` | text | MISSING FROM SHEET | |
| Cultivar verification status | `Cultivar.verificationStatus` | `UNVERIFIED`, `VERIFIED`, `REJECTED` | MISSING FROM SHEET | |
| Plot cultivar | `Plot.cultivarId` | FK, nullable | MISSING FROM SHEET | |
| Palm group label | `PalmGroup.label` | text, required | MISSING FROM SHEET | |
| Palm group cultivar | `PalmGroup.cultivarId` | FK, nullable | MISSING FROM SHEET | |
| Palm group count | `PalmGroup.count` | int, nullable | MISSING FROM SHEET | |
| Palm group age | `PalmGroup.ageYears` + `ageStatus` | float years + status | MISSING FROM SHEET | |
| Palm group planting date | `PalmGroup.plantingDate` | date | MISSING FROM SHEET | |
| Individual palm label | `DatePalm.label` | text, required | MISSING FROM SHEET | |
| Palm age | `DatePalm.ageYears` + `ageStatus` | float years + status | MISSING FROM SHEET | |
| Palm planting date | `DatePalm.plantingDate` | date | MISSING FROM SHEET | |
| Palm health observation | `DatePalm.healthStatus` | enum: `UNKNOWN`, `APPARENTLY_HEALTHY`, `SHOWING_STRESS`, `SHOWING_DISEASE_SIGNS`, `DEAD`, `OTHER` | MISSING FROM SHEET | Observation only, not a diagnosis |
| Palm production status | `DatePalm.productionStatus` | enum: `UNKNOWN`, `JUVENILE`, `PRODUCING`, `NON_PRODUCING` | MISSING FROM SHEET | |
| Palm health notes | `DatePalm.healthNotes` | text | MISSING FROM SHEET | |

### 4.3 Plot area, palm count and planting density

| Collection sheet field | Database field | Data type / unit | Status | Issue |
|---|---|---|---|---|
| Plot area | `Plot.areaHa` | float, ha, > 0 | MISSING FROM SHEET | Also needed by C9 conversion |
| Palm count | `Plot.palmCount` | int, nullable in DB | MISSING FROM SHEET | **Also missing from application input.** `palmCount` exists in the Prisma `Plot` model but is not in `plotSchema` (zod), not set in `farm.service.ts` plot create/update, and not in `FarmForms.tsx`. It cannot be recorded through the app today |
| Planting density | `Plot.plantingDensityPerHa` + `plantingDensityStatus` | float palms/ha + status | MISSING FROM SHEET | Entered/derived value with its own status |
| Irrigation method | `Plot.irrigationMethod` | enum: `BASIN`, `DRIP`, `SPRINKLER`, `OTHER`, `UNKNOWN` | MISSING FROM SHEET | Relevant to rule applicability |
| Irrigation frequency | `Plot.irrigationFrequencyPerWeek` | float, nullable | MISSING FROM SHEET | |
| Soil texture class | `Plot.soilTextureClass` | text, max 80 | MISSING FROM SHEET | |
| Plot production status | `Plot.productionStatus` | enum: `UNKNOWN`, `PRE_PRODUCTION`, `PRODUCING`, `OTHER` | MISSING FROM SHEET | Different enum from `DatePalm.productionStatus` |

### 4.4 Soil laboratory analyses (`SoilAnalysis`)

Every measurement has a value and a status (`MEASURED`, `ESTIMATED`,
`MISSING`, `ASSUMED`). Value null ⇔ status `MISSING`, enforced by the service.

| Collection sheet field | Database field | Data type / unit | Status | Issue |
|---|---|---|---|---|
| Sampling date | `sampledAt` | date `YYYY-MM-DD`, required | MISSING FROM SHEET | Mandatory; no future dates beyond +48 h |
| Lab name | `labName` | text, max 160 | MISSING FROM SHEET | Provenance |
| Lab report reference | `reportRef` | text, max 120 | MISSING FROM SHEET | Provenance |
| Lab attachment | `LabAttachment` (fileName, mimeType, sizeBytes, storagePath, uploadedById, uploadedAt) | file, exactly one of soil/water analysis | MISSING FROM SHEET | Owner-only secured download; magic-byte checked |
| Generic EC value / status / unit / method / extraction ratio | `ecValue`, `ecStatus`, `ecUnit`, `ecMethod`, `extractionRatio` | float; dS/m or mS/cm; method enum; ratio text | MISSING FROM SHEET | Distinct from ECe; never treated as ECe |
| ECe value / status / unit | `ecE`, `ecEStatus`, `ecEUnit` | float; dS/m or mS/cm | MISSING FROM SHEET | Saturated paste extract EC |
| ECe source and derivation note | `ecESource`, `ecEDerivationNote` | `MEASURED` or `DERIVED_FROM_EC`; text | MISSING FROM SHEET | Derived ECe requires a note |
| pH value / status / method | `ph`, `phStatus`, `phMethod` | float 0–14; unitless | MISSING FROM SHEET | |
| Organic matter value / status / unit | `organicMatterPct`, `organicMatterStatus`, `organicMatterUnit` | float 0–100; `%` or `g/kg` | MISSING FROM SHEET | |
| Texture class / status / note | `textureClass`, `textureStatus`, `textureNote` | text | MISSING FROM SHEET | |
| Available N / status / unit / method | `availableN`, `availableNStatus`, `availableNUnit`, `nitrogenMethod` | float ≥ 0; units below | MISSING FROM SHEET | Report as lab states it |
| Available P / status / unit / method | `availableP`, `availablePStatus`, `availablePUnit`, `phosphorusMethod` | float ≥ 0 | MISSING FROM SHEET | Form (elemental P or P2O5) is not a separate column; must be clear from unit/notes |
| Available K / status / unit / method | `availableK`, `availableKStatus`, `availableKUnit`, `potassiumMethod` | float ≥ 0 | MISSING FROM SHEET | Form (elemental K or K2O) same limitation |
| Calcium / status / unit | `calcium`, `calciumStatus`, `calciumUnit` | float ≥ 0 | MISSING FROM SHEET | |
| Magnesium / status / unit | `magnesium`, `magnesiumStatus`, `magnesiumUnit` | float ≥ 0 | MISSING FROM SHEET | |
| Sodium / status / unit | `sodium`, `sodiumStatus`, `sodiumUnit` | float ≥ 0 | MISSING FROM SHEET | |
| Chloride / status / unit | `chloride`, `chlorideStatus`, `chlorideUnit` | float ≥ 0 | MISSING FROM SHEET | |
| SAR value / status | `sar`, `sarStatus` | float, mmolc/L | MISSING FROM SHEET | Soil SAR (not the water SAR) |
| SAR source | `sarSource` | `LAB` or `COMPUTED` | MISSING FROM SHEET | Required for provenance |
| SAR formula version and input snapshot | `sarFormulaVersion`, `sarInputsJson` | text / JSON text | MISSING FROM SHEET | System-written (e.g. `SARv1`, ion values, units and refusal reason) |
| Sampling depth / status | `samplingDepthCm`, `samplingDepthStatus` | float cm | MISSING FROM SHEET | Needed before any future ppm→kg/ha conversion |
| Notes | `notes` | text | MISSING FROM SHEET | |

Allowed soil units in the zod schema:
- EC: `dS/m`, `mS/cm`
- Organic matter: `%`, `g/kg`
- Soil concentration fields (`availableN/P/K`, `calcium`, `magnesium`, `sodium`, `chloride`): `mg/kg`, `ppm`, `mg/L`, `meq/L`, `mmol/L`, `mmolc/L`, `%`, `meq/100g`
- EC methods: `SATURATED_PASTE`, `RATIO_1_5`, `RATIO_1_2`, `RATIO_1_1`, `OTHER`, `UNKNOWN`
- SAR must be computed only when Na, Ca and Mg are all present and each is in `mmolc/L`, `meq/L`, or `mg/L` (converted with equivalent weights). Other units are recorded but SAR is not computed.

### 4.5 Irrigation water laboratory analyses (`WaterAnalysis`)

| Collection sheet field | Database field | Data type / unit | Status | Issue |
|---|---|---|---|---|
| Sampling date | `sampledAt` | date `YYYY-MM-DD`, required | MISSING FROM SHEET | Mandatory |
| Lab name | `labName` | text | MISSING FROM SHEET | Provenance |
| Lab report reference | `reportRef` | text | MISSING FROM SHEET | Provenance |
| Lab attachment | `LabAttachment` (water analysis relation) | file | MISSING FROM SHEET | Same secure attachment model as soil |
| ECw value / status / unit | `ecW`, `ecWStatus`, `ecWUnit` | float; `dS/m` or `mS/cm` | MISSING FROM SHEET | Distinct from soil ECe |
| pH value / status / method | `ph`, `phStatus`, `phMethod` | float 0–14 | MISSING FROM SHEET | |
| Sodium / status / unit | `sodium`, `sodiumStatus`, `sodiumUnit` | float; `mg/L`, `meq/L`, `mmol/L`, `mmolc/L` | MISSING FROM SHEET | |
| Calcium / status / unit | `calcium`, `calciumStatus`, `calciumUnit` | same units | MISSING FROM SHEET | |
| Magnesium / status / unit | `magnesium`, `magnesiumStatus`, `magnesiumUnit` | same units | MISSING FROM SHEET | |
| Chloride / status / unit | `chloride`, `chlorideStatus`, `chlorideUnit` | same units | MISSING FROM SHEET | |
| Bicarbonate / status / unit | `bicarbonate`, `bicarbonateStatus`, `bicarbonateUnit` | same units | MISSING FROM SHEET | |
| Sulfate / status / unit | `sulfate`, `sulfateStatus`, `sulfateUnit` | same units | MISSING FROM SHEET | |
| SAR value / status | `sar`, `sarStatus` | float, mmolc/L | MISSING FROM SHEET | Water SAR — separate record and separate provenance from soil SAR |
| SAR source | `sarSource` | `LAB` or `COMPUTED` | MISSING FROM SHEET | |
| SAR formula version and input snapshot | `sarFormulaVersion`, `sarInputsJson` | text / JSON | MISSING FROM SHEET | System-written |
| Notes | `notes` | text | MISSING FROM SHEET | |

---

## 5. Mandatory and optional fields

### 5.1 Currently mandatory (enforced by API validation or required relation)

- **Farm:** `name`; owner is the signed-in user.
- **Plot:** `name`; `irrigationMethod` and `productionStatus` have defaults (`UNKNOWN`).
- **Cultivar:** management is admin-only; no required text field besides the crop module.
- **PalmGroup:** `label`. **DatePalm:** `label`; status fields have defaults.
- **SoilAnalysis / WaterAnalysis:** `sampledAt` is the only validation-required field. All measurements are optional in validation, but a missing value must have status `MISSING` (default).
- **ScientificReference:** `citationText`.
- **NutrientRequirement:** `cropModuleId`, `growthStage`, `nutrient`, `unit`, `basis`, `referenceId`.
- **RecommendationRule:** `code`, `parameter`, `operator`, `unit`, `actionType`, `cropModuleId`; validation requires at least one supporting reference (`referenceIds`). Threshold values are in practice needed for the chosen operator.
- **Fertilizer:** `commercialName`, `sourceDocument` is needed for verification per docs/06 (the validation schema makes it optional text).

### 5.2 Optional fields

- All measurement values other than the required date (`ecE`, `ecValue`, `ecW`, `ph`, organic matter, N/P/K, Ca/Mg/Na/Cl/HCO3/SO4, SAR, sampling depth) and their status/method/unit fields.
- Farm description, location, wilaya, commune, coordinates, size, notes.
- Plot area, palm count (*not enterable in the app*), planting density and its status, irrigation frequency, texture class, location, notes, cultivar.
- Cultivar optional details (`nameAr`, `nameEn`, local names, origin, source note).
- Palm age, planting date, health and production notes; palm group count, cultivar, age, planting date.
- Reference optional fields (`title`, authors, year, publisher, DOI/URL, language, relevance, notes).
- Requirement min/max values, cultivar, expected yield context, applicability note.
- Rule titles, description, nutrient, growth stage, thresholds where not required by operator, applicability, limitations, validity dates.
- Fertilizer manufacturer, formulation, physical form, percentages, g/L values, density, micronutrients, forms, notes.

### 5.3 Logically required per docs 05/07 (provisional, not hard-coded yet)

- Soil ECe and pH; water ECw and pH. Docs/07 calls this list tentative and
  says the final list is an agronomist decision. The engine takes the critical
  parameter list as input; it is not hard-coded.

---

## 6. Missing and incompatible fields

### 6.1 Missing from the sheet

1. **All farm and plot identification fields** (Farm and Plot models).
2. **All cultivar, palm group and individual palm fields.**
3. **Plot area, palm count, planting density, irrigation method and
   frequency, soil texture class.**
4. **All soil laboratory analysis fields**, including sampling date, lab
   name, report reference, lab attachment, measurement statuses, units,
   methods, extraction ratio, EC vs ECe, and soil SAR provenance.
5. **All irrigation water laboratory analysis fields**, including ECw, water
   SAR and provenance.
6. **Measurement status columns** (`MEASURED`, `ESTIMATED`, `MISSING`,
   `ASSUMED`) for every laboratory value.
7. **Unit columns per measurement** and **method columns** (pH method, N/P/K
   methods, EC method, extraction ratio).
8. **Sampling depth** for soil analyses.
9. **Source document attachment for fertilizer labels**: the sheet mentions a
   document reference, but the `Fertilizer` table has only a text field
   (`sourceDocument`); there is no file/attachment relation for labels.

### 6.2 Missing from the database (fields requested by the sheet)

1. **Local validator name/institution for references** — no
   `verifiedById` / `verifiedAt` columns on `ScientificReference`. Only an
   `AuditLog` row may exist.
2. **Rule "Medium" column** — no `medium` column on `RecommendationRule`.
   Medium must be part of the free-text `parameter`.
3. **Rule rationale / notes** — no dedicated column. It can only go into
   `description`, `conditionsNote` or `limitationsNote`.
4. **No g/L-to-mass conversion helper** and no density-based formula in the
   engine. Products with `percentageBasis = MASS_VOLUME` are refused for
   quantities by design (`PRODUCT_BASIS_NOT_SUPPORTED`).

### 6.3 Application input gap (database field not reachable through the UI/API)

- `Plot.palmCount` exists in the Prisma schema, but it is **not** in the zod
  `plotSchema`, not written by `farm.service.ts` plot create/update, and not
  present in `FarmForms.tsx`. As a result, the C9 per-ha ↔ per-palm conversion
  (`perHaToPerPalm`, `perPalmToPerHa`) and engine alternative figures can never
  get a recorded palm count from the app today. Conversion returns
  `MISSING_PALM_COUNT` and is refused correctly. This is a gap between schema
  and input layer, not a calculation error.

### 6.4 Ambiguous / incompatible definitions

| Item | Why it is ambiguous or incompatible |
|---|---|
| Rule `parameter` | Free text; no agreed vocabulary. Engine resolves only its own keys (`SOIL_EC_E`, `SOIL_EC`, `SOIL_PH`, `SOIL_OM`, `SOIL_AV_N`, `SOIL_AV_P`, `SOIL_AV_K`, `SOIL_CA`, `SOIL_MG`, `SOIL_NA`, `SOIL_CL`, `SOIL_SAR`, `WATER_EC_W`, `WATER_PH`, `WATER_NA`, `WATER_CA`, `WATER_MG`, `WATER_CL`, `WATER_HCO3`, `WATER_SO4`, `WATER_SAR`). Any other parameter is refused as `UNKNOWN_PARAMETER` |
| Rule `unit` | Free text; must equal the stored value unit string exactly (`dS/m`, `pH`, `mmolc/L`, etc.). No unit conversion in rule matching |
| Rule `growthStage` | Free text; no fixed stage vocabulary yet |
| Rule `conditionJson` | Not defined. Engine skips any rule with non-empty `conditionJson` (`RULE_CONDITION_UNSUPPORTED`) |
| Requirement `basis` | DB free text; engine accepts only `PER_PALM` and `PER_HA`. Other bases are refused (`UNSUPPORTED_BASIS`) |
| Requirement `growthStage` | Free text; vocabulary pending |
| Requirement range | Engine refuses when `minValue != maxValue` (`REQUIREMENT_RANGE_UNRESOLVED`) |
| Soil P/K reporting form | No dedicated elemental/oxide column. Form must be carried by unit or text; stored units are free text on analysis records (`availablePUnit`, `availableKUnit`) and must match rules |
| SAR on soil vs water | Separate tables/columns (`SoilAnalysis.sar`, `WaterAnalysis.sar`) — correct in DB. No sheet fields exist to collect either |
| Action types `REQUIREMENT` / `PRODUCT` | Accepted by schema but not converted to amounts in Phase 3e scope |
| Fertilizer category / forms | Descriptive only; engine quantity math supports N, P/P2O5, K/K2O only. Ca, Mg, S and micronutrients have no conversion or quantity arithmetic |

---

## 7. Scientific and data-integrity checks

### 7.1 Measured vs estimated vs assumed vs missing
- DB stores a separate status per laboratory value. The service enforces
  "value null ⇔ status MISSING".
- Statuses are preserved; missing values are never replaced by zero or a
  typical value.
- The sheet has no status columns at all. If lab values are collected on paper
  or Excel without a status column, the status would have to be assumed as
  `MEASURED`. That would violate the data-integrity policy (docs/05 §5).

### 7.2 EC vs ECe vs ECw
- Soil generic EC (`ecValue`, with method and extraction ratio) is kept
  separate from saturated-paste ECe (`ecE`) and from water ECw (`ecW`).
- No EC → ECe conversion is done. A derived ECe must be entered with a note
  (`ecESource = DERIVED_FROM_EC`, `ecEDerivationNote`).
- No EC → TDS/ppm conversion is done.
- `1 dS/m = 1 mS/cm` only.
- Rules must use the right parameter key, otherwise a generic EC can never
  match a rule expecting ECe. The sheet currently has no lab fields, so this
  distinction cannot be captured yet.

### 7.3 Soil SAR vs water SAR
- Stored separately (`SoilAnalysis.sar` with `sarSource`, `sarFormulaVersion`,
  `sarInputsJson`; `WaterAnalysis` has the same columns).
- Computed only from Na, Ca, Mg when each unit is `mmolc/L`, `meq/L`, or
  `mg/L` with recorded equivalent weights. Incompatible units are refused
  (`INCOMPATIBLE_UNITS`); missing ions are refused (`MISSING_ION`); zero
  divisor is refused (`ZERO_DIVISOR`).
- Lab-reported SAR is stored with `sarSource = LAB` and never averaged with a
  computed value.
- The engine's SAR guard refuses `mg/kg` on purpose (soil mass concentration is
  not a solution concentration) and refuses a snapshot SAR with no source.
- The sheet has no SAR source, lab/computed indicator, or ion input columns.

### 7.4 Laboratory methods and extraction ratios
- Stored on soil: `ecMethod`, `extractionRatio`, `phMethod`,
  `nitrogenMethod`, `phosphorusMethod`, `potassiumMethod`.
- Stored on water: `phMethod`.
- The sheet records "method" only in the general instructions and has a
  "Medium" column for rules. No lab method columns exist.

### 7.5 Nutrient reporting forms and units
- Soil P/K: recorded as reported. Elemental/oxide form is not a separate
  column; the unit/notes must make it clear. The engine converts only P ↔ P2O5
  and K ↔ K2O, and only in the nutrient-requirement/product path.
- Fertilizers: `nPct`, `p2o5Pct`, `k2oPct`, `caPct`, `mgPct`, `sPct` or the
  g/L equivalents, never both ideally; `percentageBasis` records the basis.
- Requirement `unit` is free text and copied into the output unit code.

### 7.6 Sampling dates and traceability
- `sampledAt` is required (ISO `YYYY-MM-DD`) on both lab analysis tables.
  Future dates beyond +48 h are rejected.
- Laboratory provenance fields: `labName`, `reportRef`, notes, and secure
  `LabAttachment` files (magic-byte check, owner-only download).
- Corrections create a new superseding analysis row, not an in-place edit.
- The sheet has no sampling date, lab name, report reference or attachment
  fields for farm data.

---

## 8. Scientific and technical risks

1. **No farm/lab collection sheet.** Real field data cannot be collected with
   the current document. The app can record it, but there is no matching paper
   or Excel sheet with the same field names, units and statuses.
2. **Status loss risk.** Without explicit status columns, lab values may be
   entered as `MEASURED` by default or as zero when absent. Both break the
   missing-data policy.
3. **EC/ECe confusion risk.** Without separate sheet fields and methods, a
   generic EC could be treated as ECe in later work.
4. **Unit mismatch risk.** Rule matching and lab validation compare unit
   strings exactly. Free-text units in the sheet can silently break rule
   matching or produce `RULE_UNIT_MISMATCH`.
5. **Palm count gap.** `Plot.palmCount` exists in the DB but cannot be entered
   in the app. Any per-ha/per-palm conversion will be refused. This affects
   C9 and future plan quantities.
6. **Parameter vocabulary gap.** Rules entered with a different parameter name
   are ignored or refused (`UNKNOWN_PARAMETER`), even if the science is
   correct.
7. **`conditionJson` gap.** Structured applicability cannot be stored yet.
   Rules with `conditionJson` are skipped.
8. **Reference verifier gap.** `ScientificReference` does not store who
   verified it or when, so the "local validator" column in the sheet has no
   direct DB target; traceability depends on `AuditLog`.
9. **Fertilizer label storage gap.** `Fertilizer.sourceDocument` is text only.
   The label document itself is not stored in the DB. Review relies on an
   external file or URL.
10. **g/L products.** Products declared per volume are refused for quantities
    until a verified density conversion formula is agreed.
11. **No agronomic values present.** The current sheet and the database
    contain no thresholds, doses or requirements. This is correct for Phase 3e
    and is not a defect.

---

## 9. Recommended changes to the collection sheet

These are recommendations only. No sheet change was made in this audit.

**Add new sheets matching the application inputs and lab schemas**
1. **Farm and plot sheet**: farm name, description, location, wilaya, commune,
   coordinates, sizeHa, notes; plot name, crop module, cultivar, areaHa, palm
   count, planting density + status, irrigation method + frequency, soil
   texture class, production status, notes.
2. **Palm / cultivar sheet**: cultivar fields (`nameAr`, `nameEn`,
   scientific name, local names, origin, source note, status); palm groups
   (label, cultivar, count, age + status, planting date); individual palms
   (label, cultivar, age + status, planting date, health status as an
   observation, production status, notes).
3. **Soil lab analysis sheet**: one row per sampling event with sampling date,
   lab name, report reference, attachment reference, then for each measurement:
   value, unit, status, method; plus EC generic and ECe as separate columns,
   EC method, extraction ratio, ECe source and derivation note, sampling depth.
4. **Water lab analysis sheet**: sampling date, lab name, report reference,
   attachment, ECw + unit + status, pH + status + method, each ion with value,
   unit, status, and water SAR + source.

**Add columns to the existing knowledge sheets**
5. Use a controlled **parameter key list** (soil keys and water keys with
   `SOIL_` / `WATER_` prefixes) instead of a free-text parameter plus a
   separate Medium column, or document that Medium is encoded in the key.
6. Use a controlled **unit list** matching the validation schema
   (`dS/m`, `mS/cm`, `mg/L`, `meq/L`, `mmolc/L`, `mg/kg`, `ppm`, `%`,
   `g/kg`, `meq/100g`, `pH`, `mmolc/L`).
7. Add a **growth-stage vocabulary** column list once agreed (still open).
8. Add an explicit note that `conditionJson` must stay blank until its format
   is agreed, and that conditions go into `conditionsNote` (plain text).
9. Add explicit fields for **status** and **verification status** on every lab
   row; keep "blank = missing, never 0" as a hard rule.
10. For fertilizers, add a column for **label document location/attachment**
    (the DB field is text), and keep % fields and g/L fields mutually
    exclusive per product.
11. For references, keep "local validator" text but record it in the audit
    notes until a DB field exists, or add `verifiedBy`/`verifiedAt` columns in
    a later phase (separate approval needed).

**Application-side gap to fix in a later approved change (not this audit)**
12. Add `palmCount` to `plotSchema`, `farm.service.ts` plot create/update, and
    the plot forms so the database field can be recorded.

---

## 10. Readiness for real-world data collection

**Not ready as a full farm/laboratory collection sheet.**
- The existing sheet covers only the scientific knowledge registries
  (references, requirements, rules, fertilizers).
- It has no fields for farm, plot, palm, cultivar, soil laboratory or water
  laboratory data. Those are required for the app and for the decision engine
  and are missing.
- Even for the four knowledge sheets, changes are needed before use:
  parameter/unit vocabularies, reference validator recording, rule rationale
  and `conditionJson` handling, and the rule medium encoding.

**Ready for the four knowledge sheets after the listed edits:**
- References, requirements, rules and fertilizer labels map closely to their
  database models. Most fields are `MATCH`.
- The remaining issues are controlled vocabularies and a few missing columns,
  listed in section 6.

**Recommended next step (waits for approval):**
Create a separate field and laboratory collection sheet that mirrors the
validation schemas and the farm/plot/palm/lab models. Do this before sending
any collection form to the field team or laboratories. Do not collect lab
values without status, unit and method columns.

---

*Read-only audit. No application code, Prisma schema, migration or existing
data was changed. No agronomic values, thresholds or doses were added.*
