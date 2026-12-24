# 02 — Database: ER Diagram, Schema and Relationships

Design constraints: SQLite locally, PostgreSQL later (no SQLite-only types,
text IDs, UTC timestamps); laboratory measurements **nullable** with an
explicit status per measurement; full historical traceability of every
recommendation (inputs + rules + references + engine version).

## 1. ER diagram (Mermaid)

```mermaid
erDiagram
  USER ||--o{ FARM : owns
  FARM ||--o{ PLOT : contains
  PLOT ||--o{ PALM_GROUP : has
  PLOT ||--o{ DATE_PALM : has
  CULTIVAR ||--o{ PLOT : planted_as
  CULTIVAR ||--o{ DATE_PALM : variety_of
  PLOT ||--o{ SOIL_ANALYSIS : sampled_by
  PLOT ||--o{ WATER_ANALYSIS : sampled_by
  SOIL_ANALYSIS ||--o{ LAB_ATTACHMENT : has
  WATER_ANALYSIS ||--o{ LAB_ATTACHMENT : has
  PLOT ||--o{ FERTILIZATION_PLAN : generates
  FERTILIZER ||--o{ PLAN_RECOMMENDATION : used_in
  FERTILIZATION_PLAN ||--o{ PLAN_RECOMMENDATION : contains
  FERTILIZATION_PLAN ||--o{ FERTILIZATION_OPERATION : schedules
  RECOMMENDATION_RULE ||--o{ PLAN_RECOMMENDATION : derived_from
  SCIENTIFIC_REFERENCE ||--o{ RULE_REFERENCE : supports
  RECOMMENDATION_RULE ||--o{ RULE_REFERENCE : cited_in
  CROP_MODULE ||--o{ CULTIVAR : classifies
  CROP_MODULE ||--o{ RECOMMENDATION_RULE : governs
  USER ||--o{ AUDIT_LOG : generates
```

## 2. Entities and fields

All entities: `id` (text PK), `createdAt`, `updatedAt` (UTC). `*Status` fields
use enum `MEASURED | ESTIMATED | MISSING | ASSUMED`. A value may be non-null
only when its status is not `MISSING`; `MISSING` ⇒ value must be `NULL`
(enforced in service layer + DB `CHECK` where supported).

### User
`id, name, email (unique), passwordHash, role (FARMER|TECHNICIAN|ADMIN),
preferredLocale (ar|en), phone?, farmName?, location?, preferredLanguageNote?,
farmSizeHa?, isActive, lastLoginAt?`
Farmer-profile fields per spec Module A live here for v1 (separate Profile
entity only if multi-profile need emerges — documented decision).

### Farm
`id, ownerId →User, name, locationText?, geoLat?, geoLong?, sizeHa?, notes?`

### Plot
`id, farmId →Farm, name, areaHa, palmCount, cultivarId? →Cultivar,
plantingDensityPerHa? (derived-or-entered, stored with its own status),
irrigationMethod (enum: BASIN|DRIP|SPRINKLER|OTHER|UNKNOWN),
irrigationFrequencyPerWeek?, soilTextureClass? (enum, entered not assumed),
productionStatus (PRE_PRODUCTION|PRODUCING|...|UNKNOWN), cropModuleId →CropModule`

### Cultivar
`id, cropModuleId →CropModule, nameAr?, nameEn?, notes?`
Seeded only from verified sources; otherwise admin-entered and flagged.

### PalmGroup / DatePalm
`PalmGroup: id, plotId, label, ageCategory (enum or ageYears + status),
count, cultivarId?`
`DatePalm: id, plotId, groupId?, tag/label, birthYear?/ageYears? + status,
cultivarId?, healthNotes?`
Groups cover the common case; individual registration is optional (spec §B).

### SoilAnalysis (one row per sampling event; history preserved)
`id, plotId, sampledAt (date), labName?, reportRef?`
Measurements — each: `<field> Float? + <field>Status enum + <field>ReportedUnit String?`:
`ecE (dS/m), ph, organicMatterPct, totalN?, availableP?, availableK?,
availableP2O5?/availableK2O? (only if lab reports oxide form — never both
silently), calcium?, magnesium?, sodium?, chloride?, sarReported?`
Plus: `textureNote?, samplingDepthCm? + status, notes?`
SAR is never written unless computable from measured Na/Ca/Mg with stated
formula (doc 08) or reported by the lab (`sarSource: LAB|COMPUTED`,
formula version recorded).

### WaterAnalysis
`id, plotId, sampledAt, labName?, reportRef?`
`ecW (dS/m), ph, sodium?, calcium?, magnesium?, chloride?, bicarbonate?,
sarReported?` — same reported/normalized + status pattern as soil.

### LabAttachment
`id, soilAnalysisId? XOR waterAnalysisId? (exactly one), fileName, mimeType,
sizeBytes, storagePath, uploadedById, uploadedAt`

### Fertilizer (doc 06)
`id, commercialName, manufacturer?, category, nPct?, p2o5Pct?, k2oPct?,
caPct?, mgPct?, sPct?, micronutrientsNote?, solubility?, applicationMethod?,
sourceDocument?, verificationStatus (UNVERIFIED|VERIFIED|REJECTED),
verifiedById?, verifiedAt?` — percentages nullable = "not on label / unknown",
never 0-filled.

### ScientificReference
`id, citationText, authors?, year?, publisher/journal?, doiOrUrl?, sourceType
(PEER_REVIEWED|FAO|ICARDA|INSTITUTION|MANUFACTURER_DOC|EXPERT),
language?, notes?, verificationStatus`

### NutrientRequirement (reference values — data, not code)
`id, cropModuleId, cultivarId?, growthStage, nutrient (N|P|P2O5|K|K2O|CA|MG|S),
minValue?, maxValue?, unit, basis (PER_PALM|PER_HA|...), expectedYieldContext?,
referenceId →ScientificReference, verificationStatus, applicabilityNote`

### RecommendationRule (data-driven thresholds — doc 07)
`id, cropModuleId, code (unique), titleAr/En?, parameter (e.g. EC_E),
operator (LT|LTE|GT|GTE|BETWEEN), thresholdMin?, thresholdMax?, unit,
conditionJson? (structured applicability: texture, stage, method...),
actionType (FLAG|INFO|REQUIREMENT|PRODUCT|WARNING), verificationStatus,
ruleVersion, validFrom?, validTo?`
`RuleReference: ruleId, referenceId, relevanceNote` (M:N).

### FertilizationPlan (immutable snapshot — traceability core)
`id, plotId, generatedAt, generatedById, engineVersion, ruleSetVersion,
cropModuleId, soilAnalysisId? (nullable = preliminary plan), waterAnalysisId?,
inputSnapshotJson (all inputs + statuses at generation time), completenessLevel,
confidenceLevel, requiresProfessionalValidation (bool), status
(DRAFT|CONFIRMED|SUPERSEDED), supersedesPlanId?`

### PlanRecommendation (one per recommendation line)
`id, planId, nutrient?, fertilizerId?, quantity?, quantityUnit
(KG_PER_PALM|G_PER_PALM|KG_PER_HA|...), applicationMethod?, timingNote?,
frequencyNote?, ruleId?, explanationAr?, explanationEn?, confidenceLevel,
warningsJson?, missingInfoJson?`
Quantities are `NULL` unless a verified requirement + verified product exist.

### FertilizationOperation (execution recording)
`id, planId, recommendationId?, executedAt, fertilizerId?, quantityApplied,
quantityUnit, method?, operatorNote?, attachmentId?`

### AuditLog
`id, userId?, action, entityType, entityId, metadataJson, createdAt`
(never stores passwords, file contents, or raw lab PDFs.)

## 3. Relationships and integrity

- `User 1—N Farm 1—N Plot`; every plot-scoped query is ownership-checked via
  `plot.farm.ownerId` (technicians: explicit share table added only when
  needed — Phase 4 decision, not v1 scope creep).
- `Plot 1—N SoilAnalysis / WaterAnalysis` — rows are never updated in place
  after confirmation except by creating a corrected row linked via `supersedesId?`
  (history + comparison requirement).
- `FertilizationPlan` references the exact analysis rows used; snapshots are
  JSON-frozen so later lab corrections cannot silently rewrite old plans.
- Deletes: restrict on entities with history (analyses, plans, references);
  soft-delete (`isActive`) for farms/plots/palms.
- Indexes: foreign keys, `Plot(farmId)`, analyses `(plotId, sampledAt)`,
  plans `(plotId, generatedAt)`, fertilizer `verificationStatus`.

## 4. PostgreSQL migration path

Change `provider` in `prisma/schema.prisma`, set `DATABASE_URL`, run
migrations. No enum/native-array/JSON-operator dependencies; snapshot JSON
works on both (SQLite text ⇄ PG `Json`). Optional later hardening:
`Float → Decimal` for measurements — a deliberate, separate migration.
