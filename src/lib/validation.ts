import { z } from "zod";

export const MEASUREMENT_STATUSES = ["MEASURED", "ESTIMATED", "MISSING", "ASSUMED"] as const;
export type MeasurementStatus = (typeof MEASUREMENT_STATUSES)[number];
export type Locale = "ar" | "en";

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8).max(128),
  preferredLocale: z.enum(["ar", "en"]).default("ar"),
  phone: z.string().trim().max(40).optional(),
  farmName: z.string().trim().max(160).optional(),
  location: z.string().trim().max(200).optional(),
  farmSizeHa: z.number().min(0).max(1_000_000).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(128),
});

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    preferredLocale: z.enum(["ar", "en"]).optional(),
    phone: z.string().trim().max(40).nullable().optional(),
    farmName: z.string().trim().max(160).nullable().optional(),
    location: z.string().trim().max(200).nullable().optional(),
    farmSizeHa: z.number().min(0).max(1_000_000).nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "EMPTY_UPDATE" });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

// ---- Phase 3b: farms, plots, cultivars, palms ----

const optionalText = (max: number) => z.string().trim().max(max).optional();
const nullableText = (max: number) => z.string().trim().max(max).nullable().optional();
const measurementStatus = z.enum(MEASUREMENT_STATUSES);
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "DATE_ISO")
  .optional();

export const farmSchema = z.object({
  name: z.string().trim().min(1).max(160),
  description: optionalText(1000),
  location: optionalText(200),
  wilaya: optionalText(120),
  commune: optionalText(120),
  geoLat: z.number().min(-90).max(90).nullable().optional(),
  geoLong: z.number().min(-180).max(180).nullable().optional(),
  sizeHa: z.number().positive().max(1_000_000).nullable().optional(),
  notes: optionalText(1000),
});
export type FarmInput = z.infer<typeof farmSchema>;

export const IRRIGATION_METHODS = ["BASIN", "DRIP", "SPRINKLER", "OTHER", "UNKNOWN"] as const;
export const plotSchema = z.object({
  name: z.string().trim().min(1).max(160),
  cultivarId: z.string().min(1).nullable().optional(),
  areaHa: z.number().positive().max(1_000_000).nullable().optional(),
  palmCount: z.number().int().min(0).max(10_000_000).nullable().optional(),
  soilTextureClass: optionalText(80),
  irrigationMethod: z.enum(IRRIGATION_METHODS).default("UNKNOWN"),
  irrigationFrequencyPerWeek: z.number().min(0).max(366).nullable().optional(),
  plantingDensityPerHa: z.number().min(0).max(1_000_000).nullable().optional(),
  plantingDensityStatus: measurementStatus.optional(),
  productionStatus: z.enum(["UNKNOWN", "PRE_PRODUCTION", "PRODUCING", "OTHER"]).default("UNKNOWN"),
  location: optionalText(200),
  notes: optionalText(1000),
});
export type PlotInput = z.infer<typeof plotSchema>;

export const cultivarSchema = z.object({
  scientificName: optionalText(160),
  nameAr: optionalText(160),
  nameEn: optionalText(160),
  localNames: optionalText(500),
  description: optionalText(2000),
  origin: optionalText(500),
  sourceNote: optionalText(1000),
  notes: optionalText(1000),
});
export type CultivarInput = z.infer<typeof cultivarSchema>;

export const palmHealthStatuses = [
  "UNKNOWN",
  "APPARENTLY_HEALTHY",
  "SHOWING_STRESS",
  "SHOWING_DISEASE_SIGNS",
  "DEAD",
  "OTHER",
] as const;
export const palmProductionStatuses = ["UNKNOWN", "JUVENILE", "PRODUCING", "NON_PRODUCING"] as const;

export const palmSchema = z.object({
  label: z.string().trim().min(1).max(120),
  cultivarId: z.string().min(1).nullable().optional(),
  groupId: z.string().min(1).nullable().optional(),
  ageYears: z.number().min(0).max(1000).nullable().optional(),
  ageStatus: measurementStatus.optional(),
  plantingDate: isoDate,
  healthStatus: z.enum(palmHealthStatuses).default("UNKNOWN"),
  productionStatus: z.enum(palmProductionStatuses).default("UNKNOWN"),
  healthNotes: optionalText(1000),
});
export type PalmInput = z.infer<typeof palmSchema>;

export const palmGroupSchema = z.object({
  label: z.string().trim().min(1).max(160),
  cultivarId: z.string().min(1).nullable().optional(),
  count: z.number().int().min(1).max(10_000_000).nullable().optional(),
  ageYears: z.number().min(0).max(1000).nullable().optional(),
  ageStatus: measurementStatus.optional(),
  plantingDate: isoDate,
  notes: optionalText(1000),
});
export type PalmGroupInput = z.infer<typeof palmGroupSchema>;

// ---- Phase 3c: soil & water laboratory analyses ----

const requiredIsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "DATE_ISO");
const ecUnit = z.enum(["dS/m", "mS/cm"]);
const soilConcUnit = z.enum(["mg/kg", "ppm", "mg/L", "meq/L", "mmol/L", "mmolc/L", "%", "meq/100g"]);
const waterConcUnit = z.enum(["mg/L", "meq/L", "mmol/L", "mmolc/L"]);
const labText = (max: number) => z.string().trim().max(max).optional();
const concValue = z.number().min(0).max(1_000_000).nullable().optional();
const phValue = z.number().min(0).max(14).nullable().optional();

export const EC_METHODS = [
  "SATURATED_PASTE", "RATIO_1_5", "RATIO_1_2", "RATIO_1_1", "OTHER", "UNKNOWN",
] as const;

export const soilAnalysisSchema = z.object({
  sampledAt: requiredIsoDate,
  labName: labText(160),
  reportRef: labText(120),
  notes: labText(2000),
  // EC (generic, method-bound — never interchangeable with ECe)
  ecValue: concValue, ecStatus: measurementStatus.optional(),
  ecUnit: ecUnit.optional(), ecMethod: z.enum(EC_METHODS).optional(),
  extractionRatio: labText(20),
  // ECe (saturated paste) — measured, or derived only with a documented note
  ecE: concValue, ecEStatus: measurementStatus.optional(),
  ecEUnit: ecUnit.optional(),
  ecESource: z.enum(["MEASURED", "DERIVED_FROM_EC"]).optional(),
  ecEDerivationNote: labText(500),
  ph: phValue, phStatus: measurementStatus.optional(), phMethod: labText(80),
  organicMatterPct: z.number().min(0).max(100).nullable().optional(),
  organicMatterStatus: measurementStatus.optional(),
  organicMatterUnit: z.enum(["%", "g/kg"]).optional(),
  textureClass: labText(80), textureStatus: measurementStatus.optional(),
  textureNote: labText(500),
  availableN: concValue, availableNStatus: measurementStatus.optional(),
  availableNUnit: soilConcUnit.optional(), nitrogenMethod: labText(80),
  availableP: concValue, availablePStatus: measurementStatus.optional(),
  availablePUnit: soilConcUnit.optional(), phosphorusMethod: labText(80),
  availableK: concValue, availableKStatus: measurementStatus.optional(),
  availableKUnit: soilConcUnit.optional(), potassiumMethod: labText(80),
  calcium: concValue, calciumStatus: measurementStatus.optional(), calciumUnit: soilConcUnit.optional(),
  magnesium: concValue, magnesiumStatus: measurementStatus.optional(), magnesiumUnit: soilConcUnit.optional(),
  sodium: concValue, sodiumStatus: measurementStatus.optional(), sodiumUnit: soilConcUnit.optional(),
  chloride: concValue, chlorideStatus: measurementStatus.optional(), chlorideUnit: soilConcUnit.optional(),
  sar: concValue, sarStatus: measurementStatus.optional(),
  sarSource: z.enum(["LAB", "COMPUTED"]).optional(),
  samplingDepthCm: z.number().min(0).max(10000).nullable().optional(),
  samplingDepthStatus: measurementStatus.optional(),
});
export type SoilAnalysisInput = z.infer<typeof soilAnalysisSchema>;

export const waterAnalysisSchema = z.object({
  sampledAt: requiredIsoDate,
  labName: labText(160),
  reportRef: labText(120),
  notes: labText(2000),
  ecW: concValue, ecWStatus: measurementStatus.optional(),
  ecWUnit: ecUnit.optional(),
  ph: phValue, phStatus: measurementStatus.optional(), phMethod: labText(80),
  sodium: concValue, sodiumStatus: measurementStatus.optional(), sodiumUnit: waterConcUnit.optional(),
  calcium: concValue, calciumStatus: measurementStatus.optional(), calciumUnit: waterConcUnit.optional(),
  magnesium: concValue, magnesiumStatus: measurementStatus.optional(), magnesiumUnit: waterConcUnit.optional(),
  chloride: concValue, chlorideStatus: measurementStatus.optional(), chlorideUnit: waterConcUnit.optional(),
  bicarbonate: concValue, bicarbonateStatus: measurementStatus.optional(), bicarbonateUnit: waterConcUnit.optional(),
  sulfate: concValue, sulfateStatus: measurementStatus.optional(), sulfateUnit: waterConcUnit.optional(),
  sar: concValue, sarStatus: measurementStatus.optional(),
  sarSource: z.enum(["LAB", "COMPUTED"]).optional(),
});
export type WaterAnalysisInput = z.infer<typeof waterAnalysisSchema>;

// ---- Phase 3d: knowledge base (fertilizers, references, rules) ----

const pct = z.number().min(0).max(100).nullable().optional();
const concGL = z.number().min(0).max(1_000_000).nullable().optional();

export const FERTILIZER_CATEGORIES = [
  "STRAIGHT_N", "STRAIGHT_P", "STRAIGHT_K", "COMPOUND_NPK", "ORGANIC", "OTHER",
] as const;
export const PHYSICAL_FORMS = ["SOLID", "LIQUID", "GRANULAR", "POWDER", "OTHER", "UNKNOWN"] as const;

export const fertilizerSchema = z.object({
  commercialName: z.string().trim().min(1).max(200),
  manufacturer: labText(200),
  category: z.enum(FERTILIZER_CATEGORIES).default("OTHER"),
  formulation: labText(120),
  physicalForm: z.enum(PHYSICAL_FORMS).default("UNKNOWN"),
  percentageBasis: z.enum(["MASS_PCT", "MASS_VOLUME", "UNKNOWN"]).default("UNKNOWN"),
  nPct: pct, p2o5Pct: pct, k2oPct: pct, caPct: pct, mgPct: pct, sPct: pct,
  nGPerL: concGL, p2o5GPerL: concGL, k2oGPerL: concGL,
  densityValue: z.number().positive().max(100).nullable().optional(),
  densityUnit: labText(20),
  micronutrientsNote: labText(1000),
  nutrientForms: labText(500),
  compositionNote: labText(1000),
  solubility: labText(200),
  applicationMethod: labText(200),
  sourceDocument: labText(500),
  notes: labText(1000),
});
export type FertilizerInput = z.infer<typeof fertilizerSchema>;

export const REFERENCE_SOURCE_TYPES = [
  "PEER_REVIEWED", "UNIVERSITY", "FAO", "ICARDA", "INSTITUTION",
  "MANUFACTURER_DOC", "EXPERT", "BOOK",
] as const;
export const REFERENCE_STATUSES = [
  "UNVERIFIED", "VERIFIED_PUBLISHED", "LOCALLY_VALIDATED", "PROVISIONAL", "REJECTED",
] as const;

export const referenceSchema = z.object({
  title: labText(300),
  citationText: z.string().trim().min(1).max(2000),
  authors: labText(500),
  year: z.number().int().min(1800).max(2100).nullable().optional(),
  publisherOrJournal: labText(300),
  doiOrUrl: labText(500),
  sourceType: z.enum(REFERENCE_SOURCE_TYPES).default("INSTITUTION"),
  language: labText(60),
  cropRelevance: labText(200),
  geoRelevance: labText(300),
  topics: labText(500),
  applicabilityNote: labText(1000),
  limitationsNote: labText(1000),
  notes: labText(1000),
});
export type ReferenceInput = z.infer<typeof referenceSchema>;

export const RULE_STATUSES = [
  "UNVERIFIED", "PROVISIONAL", "VERIFIED_PUBLISHED", "LOCALLY_VALIDATED",
  "EXPERT_RULE", "REJECTED", "SUPERSEDED",
] as const;
export const APPROVED_RULE_STATUSES = [
  "VERIFIED_PUBLISHED", "LOCALLY_VALIDATED", "EXPERT_RULE",
] as const;

export const ruleSchema = z.object({
  code: z.string().trim().min(1).max(120),
  titleAr: labText(200),
  titleEn: labText(200),
  description: labText(2000),
  nutrient: labText(40),
  growthStage: labText(120),
  parameter: z.string().trim().min(1).max(80),
  operator: z.enum(["LT", "LTE", "GT", "GTE", "BETWEEN"]),
  thresholdMin: z.number().nullable().optional(),
  thresholdMax: z.number().nullable().optional(),
  unit: z.string().trim().min(1).max(40),
  conditionsNote: labText(2000),
  limitationsNote: labText(2000),
  inputVariablesJson: labText(2000),
  conditionJson: labText(2000),
  actionType: z.enum(["FLAG", "INFO", "REQUIREMENT", "PRODUCT", "WARNING"]),
  validFrom: isoDate, validTo: isoDate,
  referenceIds: z.array(z.string().min(1)).min(1).max(50),
});
export type RuleInput = z.infer<typeof ruleSchema>;
