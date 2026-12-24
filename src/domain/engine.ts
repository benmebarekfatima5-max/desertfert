// DesertFert 360 — Phase 3e decision engine (pure domain logic).
// Spec: docs/07-recommendation-engine.md, docs/08-nutrient-conversions-and-tests.md
//
// This module contains NO agronomic constants. Every threshold, requirement,
// product composition, parameter name and critical-parameter list comes from
// the explicit inputs given by the caller. Only active, verified records are
// used. Unverified or inactive records are ignored, as if absent.
//
// Fixture rules, requirements and products belong in tests only and are never
// stored in a database or seeded into the application.
//
// Open scientific definitions are handled by refusing rather than guessing:
// - no critical-parameter list is hard-coded; the caller must supply one,
// - conditionJson has no agreed structure, so a rule that has one is skipped,
// - requirement ranges are not collapsed to one value,
// - competing verified products are not chosen between,
// - unsupported units, bases and nutrient forms produce an explicit refusal.

import {
  ValidationError,
  alignNutrientAmount,
  computeSarWithUnits,
  perHaToPerPalm,
  perPalmToPerHa,
  productQuantity,
  type NutrientForm,
  type SarIonProvenance,
} from "./units";

/** Semver of the pure domain engine (bump on behaviour changes). */
export const ENGINE_VERSION = "0.1.0";

export type LabStatus = "MEASURED" | "ESTIMATED" | "ASSUMED" | "MISSING";
export type Confidence = "HIGH" | "MEDIUM" | "LOW";

export interface LabValue {
  value?: number | null;
  unit?: string | null;
  status?: string | null;
}

export interface SarSnapshotValue extends LabValue {
  source?: "LAB" | "COMPUTED" | null;
}

export interface SoilSnapshot {
  ecE?: LabValue | null;
  ecValue?: LabValue | null;
  ph?: LabValue | null;
  organicMatterPct?: LabValue | null;
  availableN?: LabValue | null;
  availableP?: LabValue | null;
  availableK?: LabValue | null;
  calcium?: LabValue | null;
  magnesium?: LabValue | null;
  sodium?: LabValue | null;
  chloride?: LabValue | null;
  sar?: SarSnapshotValue | null;
}

export interface WaterSnapshot {
  ecW?: LabValue | null;
  ph?: LabValue | null;
  sodium?: LabValue | null;
  calcium?: LabValue | null;
  magnesium?: LabValue | null;
  chloride?: LabValue | null;
  bicarbonate?: LabValue | null;
  sulfate?: LabValue | null;
  sar?: SarSnapshotValue | null;
}

export interface PlotSnapshot {
  areaHa?: number | null;
  palmCount?: number | null;
  soilTextureClass?: string | null;
  irrigationMethod?: string | null;
}

export interface PlanRequest {
  /** ISO date/time used for rule validity windows. Never read from a clock here. */
  asOf: string;
  cropModuleId: string;
  cultivarId?: string | null;
  growthStage?: string | null;
  expectedYield?: number | null;
  plot: PlotSnapshot;
  soilAnalysis?: SoilSnapshot | null;
  waterAnalysis?: WaterSnapshot | null;
}

export type RuleOperator = "LT" | "LTE" | "GT" | "GTE" | "BETWEEN";
export type RuleActionType = "FLAG" | "INFO" | "REQUIREMENT" | "PRODUCT" | "WARNING";

export interface EngineRule {
  id: string;
  code?: string | null;
  cropModuleId: string;
  nutrient?: string | null;
  growthStage?: string | null;
  parameter: string;
  operator: RuleOperator;
  thresholdMin?: number | null;
  thresholdMax?: number | null;
  unit: string;
  actionType: RuleActionType;
  verificationStatus: string;
  isActive: boolean;
  ruleVersion: number;
  validFrom?: string | null;
  validTo?: string | null;
  titleAr?: string | null;
  titleEn?: string | null;
  descriptionAr?: string | null;
  descriptionEn?: string | null;
  /**
   * Not evaluated in this phase: no structure is agreed yet (docs/07 and the
   * Phase 3e readiness report). Any non-empty value makes the rule skipped
   * with an explicit "RULE_CONDITION_UNSUPPORTED" note.
   */
  conditionJson?: string | null;
  referenceIds?: string[];
}

export interface EngineRequirement {
  id: string;
  cropModuleId: string;
  cultivarId?: string | null;
  growthStage: string;
  nutrient: string;
  minValue?: number | null;
  maxValue?: number | null;
  unit: string;
  basis: string;
  expectedYieldContext?: string | null;
  verificationStatus: string;
  referenceIds?: string[];
}

export interface EngineFertilizer {
  id: string;
  commercialName: string;
  verificationStatus: string;
  isActive: boolean;
  nPct?: number | null;
  p2o5Pct?: number | null;
  k2oPct?: number | null;
  caPct?: number | null;
  mgPct?: number | null;
  sPct?: number | null;
  nGPerL?: number | null;
  p2o5GPerL?: number | null;
  k2oGPerL?: number | null;
  percentageBasis?: string | null;
}

export interface KnowledgeSnapshot {
  rules: EngineRule[];
  requirements: EngineRequirement[];
  fertilizers: EngineFertilizer[];
  /**
   * Parameter keys that decide whether a plan is preliminary. The final list
   * is an agronomist decision (unresolved), so it is an explicit input and
   * never hard-coded here. When omitted, criticality cannot be judged.
   */
  criticalParameters?: string[];
}

export interface SarProvenance {
  source: "LAB" | "COMPUTED" | "NONE";
  status: LabStatus;
  value: number | null;
  reason: string | null;
  inputs: SarIonProvenance[];
}

export interface PlanLine {
  kind: "FLAG" | "WARNING" | "INFO" | "REQUIREMENT";
  nutrient: string | null;
  /** Common nutrient form used for the quantity (after alignment), or null. */
  nutrientForm: string | null;
  /** Form declared on the fertilizer label, or null. */
  productDeclaredForm: string | null;
  fertilizerId: string | null;
  quantity: number | null;
  quantityUnit: string | null;
  altQuantity: number | null;
  altQuantityUnit: string | null;
  ruleId: string | null;
  requirementId: string | null;
  referenceIds: string[];
  reasonAr: string;
  reasonEn: string;
  confidence: Confidence;
  missingInfo: string[];
  warnings: string[];
}

export interface EnginePlan {
  engineVersion: string;
  /** Deterministic hash over the IDs and versions of rules actually used. */
  ruleSetVersion: string;
  preliminary: boolean;
  confidence: Confidence;
  confidenceReasons: string[];
  requiresProfessionalValidation: boolean;
  missingInfo: string[];
  warnings: string[];
  lines: PlanLine[];
  /** Rule IDs actually used, sorted. */
  usedRuleIds: string[];
  /** SAR origin and inputs for soil and water (LAB, COMPUTED or refused with reason). */
  sar: { soil: SarProvenance; water: SarProvenance };
}

// ---------------------------------------------------------------------------
// Engineering vocabularies (not agronomic thresholds)
// ---------------------------------------------------------------------------

const ALLOWED_VERIFICATION = new Set([
  "VERIFIED",
  "VERIFIED_PUBLISHED",
  "LOCALLY_VALIDATED",
  "EXPERT_RULE",
  "PROVISIONAL",
]);

/**
 * Parameter keys the engine can resolve. Soil and water keys are prefixed so a
 * rule can never match the wrong medium. This vocabulary is a proposal and is
 * still open for agronomist confirmation (data request sheet, Part F.2).
 */
const SOIL_FIELDS: Record<string, { field: keyof SoilSnapshot; defaultUnit: string | null }> = {
  SOIL_EC_E: { field: "ecE", defaultUnit: "dS/m" },
  SOIL_EC: { field: "ecValue", defaultUnit: "dS/m" },
  SOIL_PH: { field: "ph", defaultUnit: "pH" },
  SOIL_OM: { field: "organicMatterPct", defaultUnit: "%" },
  SOIL_AV_N: { field: "availableN", defaultUnit: null },
  SOIL_AV_P: { field: "availableP", defaultUnit: null },
  SOIL_AV_K: { field: "availableK", defaultUnit: null },
  SOIL_CA: { field: "calcium", defaultUnit: null },
  SOIL_MG: { field: "magnesium", defaultUnit: null },
  SOIL_NA: { field: "sodium", defaultUnit: null },
  SOIL_CL: { field: "chloride", defaultUnit: null },
};

const WATER_FIELDS: Record<string, { field: keyof WaterSnapshot; defaultUnit: string | null }> = {
  WATER_EC_W: { field: "ecW", defaultUnit: "dS/m" },
  WATER_PH: { field: "ph", defaultUnit: "pH" },
  WATER_NA: { field: "sodium", defaultUnit: null },
  WATER_CA: { field: "calcium", defaultUnit: null },
  WATER_MG: { field: "magnesium", defaultUnit: null },
  WATER_CL: { field: "chloride", defaultUnit: null },
  WATER_HCO3: { field: "bicarbonate", defaultUnit: null },
  WATER_SO4: { field: "sulfate", defaultUnit: null },
};

/** Parameters treated as salinity-related for the professional-validation flag (docs/07 stage 3). */
const SALINITY_PARAMETERS = new Set([
  "SOIL_EC_E",
  "SOIL_EC",
  "SOIL_SAR",
  "SOIL_NA",
  "SOIL_CL",
  "WATER_EC_W",
  "WATER_SAR",
  "WATER_NA",
  "WATER_CL",
]);

// ---------------------------------------------------------------------------
// Small pure utilities
// ---------------------------------------------------------------------------

function cmpId(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function dedupe(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    if (!seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

/** Deterministic FNV-1a-based hash as 16 hex chars. No external dependencies. */
function hashString(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 = (Math.imul(h2 ^ c, 0x85ebca6b) + i) >>> 0;
  }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
}

/**
 * Deterministic rule-set version over the IDs and versions of the rules
 * actually used. Sorted before hashing. An empty set has a stable version.
 */
export function computeRuleSetVersion(rules: Array<{ id: string; ruleVersion: number }>): string {
  const canonical = [...rules]
    .sort((a, b) => cmpId(a.id, b.id) || a.ruleVersion - b.ruleVersion)
    .map((r) => `${r.id}@${r.ruleVersion}`)
    .join(";");
  return `rs1-${hashString(canonical)}`;
}

function normalizeStatus(status: string | null | undefined, hasValue: boolean): LabStatus {
  if (!hasValue) return "MISSING";
  if (status === null || status === undefined) return "MEASURED";
  if (status === "MEASURED" || status === "ESTIMATED" || status === "ASSUMED") return status;
  if (status === "MISSING") return "MISSING";
  throw new ValidationError(`Unknown laboratory status: ${String(status)}`);
}

type Resolved =
  | { ok: true; value: number; status: LabStatus; unit: string }
  | { ok: false; reason: string };

function resolveValue(
  raw: LabValue | null | undefined,
  defaultUnit: string | null,
  name: string,
): Resolved {
  if (!raw || raw.value === null || raw.value === undefined) return { ok: false, reason: "MISSING" };
  const status = normalizeStatus(raw.status, true);
  if (status === "MISSING") return { ok: false, reason: "MISSING" };
  if (!Number.isFinite(raw.value) || raw.value < 0) {
    throw new ValidationError(`${name} must be a finite number >= 0, got ${raw.value}`);
  }
  const unit = raw.unit ?? defaultUnit;
  if (!unit) return { ok: false, reason: "NO_UNIT" };
  return { ok: true, value: raw.value, status, unit };
}

type SarResolved =
  | { ok: true; value: number; status: LabStatus; unit: "mmolc/L"; provenance: SarProvenance }
  | { ok: false; reason: string; provenance: SarProvenance };

function resolveSar(snapshot: SoilSnapshot | WaterSnapshot | null | undefined): SarResolved {
  if (!snapshot) {
    return {
      ok: false,
      reason: "ANALYSIS_NOT_PROVIDED",
      provenance: {
        source: "NONE",
        status: "MISSING",
        value: null,
        reason: "ANALYSIS_NOT_PROVIDED",
        inputs: [],
      },
    };
  }
  if (snapshot.sar && snapshot.sar.value !== null && snapshot.sar.value !== undefined) {
    if (snapshot.sar.source !== "LAB" && snapshot.sar.source !== "COMPUTED") {
      const reason = "SAR_SOURCE_MISSING";
      return {
        ok: false,
        reason,
        provenance: { source: "NONE", status: "MISSING", value: null, reason, inputs: [] },
      };
    }
    const status = normalizeStatus(snapshot.sar.status, true);
    if (status === "MISSING") {
      return {
        ok: false,
        reason: "MISSING",
        provenance: { source: snapshot.sar.source, status, value: null, reason: "MISSING", inputs: [] },
      };
    }
    if (!Number.isFinite(snapshot.sar.value) || snapshot.sar.value < 0) {
      throw new ValidationError(`SAR must be a finite number >= 0, got ${snapshot.sar.value}`);
    }
    return {
      ok: true,
      value: snapshot.sar.value,
      status,
      unit: "mmolc/L",
      provenance: {
        source: snapshot.sar.source,
        status,
        value: snapshot.sar.value,
        reason: null,
        inputs: [],
      },
    };
  }
  const ions = [snapshot.sodium, snapshot.calcium, snapshot.magnesium];
  if (ions.some((i) => !i || i.value === null || i.value === undefined)) {
    const reason = "SAR_MISSING_ION";
    return {
      ok: false,
      reason,
      provenance: { source: "NONE", status: "MISSING", value: null, reason, inputs: [] },
    };
  }
  const sar = computeSarWithUnits(
    { value: snapshot.sodium?.value, unit: snapshot.sodium?.unit, status: snapshot.sodium?.status },
    { value: snapshot.calcium?.value, unit: snapshot.calcium?.unit, status: snapshot.calcium?.status },
    { value: snapshot.magnesium?.value, unit: snapshot.magnesium?.unit, status: snapshot.magnesium?.status },
  );
  if (!sar.ok) {
    const reason = `SAR_${sar.reason}`;
    return {
      ok: false,
      reason,
      provenance: { source: "NONE", status: "MISSING", value: null, reason, inputs: [] },
    };
  }
  return {
    ok: true,
    value: sar.value,
    status: sar.status,
    unit: "mmolc/L",
    provenance: {
      source: "COMPUTED",
      status: sar.status,
      value: sar.value,
      reason: null,
      inputs: sar.inputs,
    },
  };
}

function resolveParameter(
  key: string,
  soil: SoilSnapshot | null | undefined,
  water: WaterSnapshot | null | undefined,
  soilSar: SarResolved,
  waterSar: SarResolved,
): Resolved {
  if (key === "SOIL_SAR") {
    return soilSar.ok
      ? { ok: true, value: soilSar.value, status: soilSar.status, unit: soilSar.unit }
      : { ok: false, reason: soilSar.reason };
  }
  if (key === "WATER_SAR") {
    return waterSar.ok
      ? { ok: true, value: waterSar.value, status: waterSar.status, unit: waterSar.unit }
      : { ok: false, reason: waterSar.reason };
  }
  if (key in SOIL_FIELDS) {
    if (!soil) return { ok: false, reason: "ANALYSIS_NOT_PROVIDED" };
    const spec = SOIL_FIELDS[key];
    return resolveValue(soil[spec.field] as LabValue | null | undefined, spec.defaultUnit, key);
  }
  if (key in WATER_FIELDS) {
    if (!water) return { ok: false, reason: "ANALYSIS_NOT_PROVIDED" };
    const spec = WATER_FIELDS[key];
    return resolveValue(water[spec.field] as LabValue | null | undefined, spec.defaultUnit, key);
  }
  return { ok: false, reason: "UNKNOWN_PARAMETER" };
}

function snapshotHasEstimated(snapshot: SoilSnapshot | WaterSnapshot | null | undefined): boolean {
  if (!snapshot) return false;
  return Object.values(snapshot).some(
    (v) =>
      v !== null &&
      typeof v === "object" &&
      (v as LabValue).value !== null &&
      (v as LabValue).value !== undefined &&
      ((v as LabValue).status === "ESTIMATED" || (v as LabValue).status === "ASSUMED"),
  );
}

function ruleMatches(value: number, rule: EngineRule): boolean | null {
  const min = rule.thresholdMin;
  const max = rule.thresholdMax;
  switch (rule.operator) {
    case "LT":
      if (min === null || min === undefined || !Number.isFinite(min)) return null;
      return value < min;
    case "LTE":
      if (min === null || min === undefined || !Number.isFinite(min)) return null;
      return value <= min;
    case "GT":
      if (min === null || min === undefined || !Number.isFinite(min)) return null;
      return value > min;
    case "GTE":
      if (min === null || min === undefined || !Number.isFinite(min)) return null;
      return value >= min;
    case "BETWEEN":
      if (min === null || min === undefined || max === null || max === undefined) return null;
      if (!Number.isFinite(min) || !Number.isFinite(max) || min > max) return null;
      return value >= min && value <= max;
    default:
      return null;
  }
}

const NUTRIENT_FORM_SPEC: Record<
  string,
  {
    commonForm: NutrientForm;
    productField: "nPct" | "p2o5Pct" | "k2oPct";
    gPerLField: "nGPerL" | "p2o5GPerL" | "k2oGPerL";
  }
> = {
  N: { commonForm: "N", productField: "nPct", gPerLField: "nGPerL" },
  P: { commonForm: "P2O5", productField: "p2o5Pct", gPerLField: "p2o5GPerL" },
  P2O5: { commonForm: "P2O5", productField: "p2o5Pct", gPerLField: "p2o5GPerL" },
  K: { commonForm: "K2O", productField: "k2oPct", gPerLField: "k2oGPerL" },
  K2O: { commonForm: "K2O", productField: "k2oPct", gPerLField: "k2oGPerL" },
};

function emptyLine(kind: PlanLine["kind"]): PlanLine {
  return {
    kind,
    nutrient: null,
    nutrientForm: null,
    productDeclaredForm: null,
    fertilizerId: null,
    quantity: null,
    quantityUnit: null,
    altQuantity: null,
    altQuantityUnit: null,
    ruleId: null,
    requirementId: null,
    referenceIds: [],
    reasonAr: "",
    reasonEn: "",
    confidence: "LOW",
    missingInfo: [],
    warnings: [],
  };
}

function confidenceRank(c: Confidence): number {
  return c === "HIGH" ? 3 : c === "MEDIUM" ? 2 : 1;
}

// ---------------------------------------------------------------------------
// Engine
// ---------------------------------------------------------------------------

export function runEngine(request: PlanRequest, knowledge: KnowledgeSnapshot): EnginePlan {
  if (!request.cropModuleId || !request.cropModuleId.trim()) {
    throw new ValidationError("cropModuleId is required");
  }
  const asOfMs = Date.parse(request.asOf);
  if (Number.isNaN(asOfMs)) throw new ValidationError(`Invalid asOf date: ${request.asOf}`);

  const missingInfo: string[] = [];
  const warnings: string[] = [];
  const lines: PlanLine[] = [];

  const soil = request.soilAnalysis;
  const water = request.waterAnalysis;
  const soilSar = resolveSar(soil);
  const waterSar = resolveSar(water);

  // ---- Completeness of critical parameters (explicit input, never invented) -
  if (!soil) missingInfo.push("SOIL_ANALYSIS_NOT_PROVIDED");
  if (!water) missingInfo.push("WATER_ANALYSIS_NOT_PROVIDED");
  const criticalList = knowledge.criticalParameters ?? [];
  const criticalMissing: string[] = [];
  if (criticalList.length === 0) {
    missingInfo.push("CRITICAL_PARAMETERS_NOT_CONFIGURED");
  } else {
    for (const key of [...criticalList].sort(cmpId)) {
      const resolved = resolveParameter(key, soil, water, soilSar, waterSar);
      if (!resolved.ok) {
        criticalMissing.push(key);
        missingInfo.push(`CRITICAL_MISSING:${key}`);
      }
    }
  }

  // ---- Eligible verified pools --------------------------------------------
  const eligibleRules = knowledge.rules
    .filter((rule) => {
      if (!rule.isActive) return false;
      if (!ALLOWED_VERIFICATION.has(rule.verificationStatus)) return false;
      if (rule.cropModuleId !== request.cropModuleId) return false;
      if (rule.validFrom) {
        const t = Date.parse(rule.validFrom);
        if (Number.isNaN(t)) throw new ValidationError(`Invalid validFrom on rule ${rule.id}`);
        if (asOfMs < t) return false;
      }
      if (rule.validTo) {
        const t = Date.parse(rule.validTo);
        if (Number.isNaN(t)) throw new ValidationError(`Invalid validTo on rule ${rule.id}`);
        if (asOfMs > t) return false;
      }
      return true;
    })
    .sort((a, b) => cmpId(a.id, b.id));

  const verifiedFertilizers = knowledge.fertilizers.filter(
    (f) => f.isActive && f.verificationStatus === "VERIFIED",
  );

  const eligibleRequirements = knowledge.requirements
    .filter(
      (req) =>
        req.cropModuleId === request.cropModuleId &&
        ALLOWED_VERIFICATION.has(req.verificationStatus) &&
        (req.cultivarId === null || req.cultivarId === undefined || req.cultivarId === request.cultivarId),
    )
    .sort((a, b) => cmpId(a.id, b.id));

  if (eligibleRules.length === 0) missingInfo.push("NO_VERIFIED_RULES_FOR_MODULE");
  if (eligibleRequirements.length === 0) missingInfo.push("NO_VERIFIED_REQUIREMENTS_FOR_MODULE");
  if (verifiedFertilizers.length === 0) missingInfo.push("NO_VERIFIED_FERTILIZERS");

  const explanationOnly = eligibleRules.length === 0 && eligibleRequirements.length === 0;

  // ---- Stage 3/4: rule evaluation (salinity flags + interpretation) --------
  let salinityFlagActive = false;
  let provisionalUsed = false;
  const usedRules: EngineRule[] = [];

  for (const rule of eligibleRules) {
    if (rule.actionType === "REQUIREMENT" || rule.actionType === "PRODUCT") {
      // Requirement/product rules are not converted into amounts in this scope.
      continue;
    }
    // No conditionJson structure is agreed yet: skip and record, never evaluate.
    if (rule.conditionJson !== null && rule.conditionJson !== undefined && rule.conditionJson.trim() !== "") {
      missingInfo.push(`RULE_CONDITION_UNSUPPORTED:${rule.id}`);
      continue;
    }
    if (rule.growthStage) {
      if (!request.growthStage || request.growthStage.trim() === "") {
        missingInfo.push("GROWTH_STAGE_MISSING");
        continue;
      }
      if (rule.growthStage !== request.growthStage) continue;
    }

    const resolved = resolveParameter(rule.parameter, soil, water, soilSar, waterSar);
    if (!resolved.ok) {
      missingInfo.push(`MISSING_FOR_RULE:${rule.id}:${rule.parameter}:${resolved.reason}`);
      continue;
    }
    if (resolved.unit !== rule.unit) {
      missingInfo.push(
        `RULE_UNIT_MISMATCH:${rule.id}:${rule.parameter}:${resolved.unit}!=${rule.unit}`,
      );
      continue;
    }
    const matched = ruleMatches(resolved.value, rule);
    if (matched === null) {
      missingInfo.push(`RULE_THRESHOLD_INVALID:${rule.id}`);
      continue;
    }
    if (!matched) continue;

    const isSalinity = SALINITY_PARAMETERS.has(rule.parameter);
    const line = emptyLine(
      rule.actionType === "FLAG" ? "FLAG" : rule.actionType === "WARNING" ? "WARNING" : "INFO",
    );
    line.nutrient = rule.nutrient ?? null;
    line.ruleId = rule.id;
    line.referenceIds = [...(rule.referenceIds ?? [])].sort(cmpId);
    line.reasonEn =
      rule.titleEn ?? rule.descriptionEn ?? `Rule ${rule.code ?? rule.id} matched`;
    line.reasonAr = rule.titleAr ?? rule.descriptionAr ?? line.reasonEn;
    if (rule.verificationStatus === "PROVISIONAL") {
      line.warnings.push("PROVISIONAL_RULE");
      provisionalUsed = true;
    }
    if (isSalinity && (rule.actionType === "FLAG" || rule.actionType === "WARNING")) {
      salinityFlagActive = true;
      line.warnings.push("SALINITY_FLAG_REQUIRES_PROFESSIONAL_VALIDATION");
      warnings.push("SALINITY_FLAG_REQUIRES_PROFESSIONAL_VALIDATION");
    }
    lines.push(line);
    usedRules.push(rule);
  }

  // ---- Stage 5-7: verified requirements and fertilizer conversion ----------
  const plotArea = request.plot?.areaHa ?? null;
  const plotPalms = request.plot?.palmCount ?? null;

  if (request.growthStage && request.growthStage.trim() !== "") {
    for (const req of eligibleRequirements) {
      if (req.growthStage !== request.growthStage) continue;
      if (req.expectedYieldContext && (request.expectedYield === null || request.expectedYield === undefined)) {
        missingInfo.push(`EXPECTED_YIELD_MISSING_FOR_REQUIREMENT:${req.id}`);
        continue;
      }
      const line = emptyLine("REQUIREMENT");
      line.requirementId = req.id;
      line.nutrient = req.nutrient;
      line.referenceIds = [...(req.referenceIds ?? [])].sort(cmpId);
      line.reasonEn = `Nutrient requirement for ${req.nutrient} (${req.growthStage})`;
      line.reasonAr = `احتياج العنصر ${req.nutrient} (${req.growthStage})`;
      if (req.verificationStatus === "PROVISIONAL") {
        line.warnings.push("PROVISIONAL_REQUIREMENT");
        provisionalUsed = true;
      }

      const nutrient = req.nutrient.trim().toUpperCase();
      const spec = NUTRIENT_FORM_SPEC[nutrient];
      const unitNorm = req.unit.trim().toUpperCase();
      const basis = req.basis.trim().toUpperCase();
      const supportedBasis = basis === "PER_PALM" || basis === "PER_HA";

      if (!spec) {
        line.warnings.push("UNSUPPORTED_NUTRIENT_FORM_NO_CONVERSION");
        lines.push(line);
        continue;
      }
      line.nutrientForm = spec.commonForm;

      // Exact requirement amount only. A range is never collapsed to one value.
      const min = req.minValue ?? null;
      const max = req.maxValue ?? null;
      if (min === null || max === null) {
        line.warnings.push("REQUIREMENT_AMOUNT_MISSING");
        lines.push(line);
        continue;
      }
      if (!Number.isFinite(min) || !Number.isFinite(max) || min < 0 || max < 0) {
        throw new ValidationError(`Invalid requirement amount on ${req.id}`);
      }
      if (min !== max) {
        line.warnings.push("REQUIREMENT_RANGE_UNRESOLVED");
        lines.push(line);
        continue;
      }
      if (!supportedBasis) {
        line.warnings.push("UNSUPPORTED_BASIS");
        lines.push(line);
        continue;
      }

      // Form alignment before division (C8).
      const alignedAmount =
        nutrient === spec.commonForm
          ? min
          : alignNutrientAmount(min, nutrient as NutrientForm, spec.commonForm);
      line.quantityUnit = `${unitNorm}_${basis}`;

      // Select verified products that declare the aligned nutrient (MASS_PCT only).
      // Products declaring the nutrient only per volume (g/L) are recognised as
      // declaring it but are refused: no g/L to mass-fraction conversion exists.
      const declaring = verifiedFertilizers.filter((f) => {
        const pct = f[spec.productField];
        const gPerL = f[spec.gPerLField];
        const hasPct = typeof pct === "number" && Number.isFinite(pct) && pct > 0;
        const hasGPerL = typeof gPerL === "number" && Number.isFinite(gPerL) && gPerL > 0;
        return hasPct || hasGPerL;
      });
      const usable = declaring.filter((f) => {
        const pct = f[spec.productField];
        return (
          f.percentageBasis === "MASS_PCT" &&
          typeof pct === "number" &&
          Number.isFinite(pct) &&
          pct > 0
        );
      });

      if (usable.length > 1) {
        line.warnings.push("MULTIPLE_VERIFIED_PRODUCTS_NO_SELECTION_RULE");
        lines.push(line);
        continue;
      }
      if (usable.length === 0) {
        line.warnings.push(
          declaring.length > 0 ? "PRODUCT_BASIS_NOT_SUPPORTED" : "NO_VERIFIED_PRODUCT",
        );
        lines.push(line);
        continue;
      }

      const product = usable[0];
      const pct = product[spec.productField] as number;
      const pq = productQuantity(alignedAmount, pct);
      if (!pq.ok) {
        line.warnings.push(pq.reason);
        lines.push(line);
        continue;
      }

      line.fertilizerId = product.id;
      line.productDeclaredForm = spec.commonForm;
      line.quantity = pq.quantity;

      // Record both per-ha and per-palm figures when the plot has recorded data;
      // refuse the conversion with a reason when area or palm count is missing (C9).
      if (basis === "PER_HA") {
        const alt = perHaToPerPalm(pq.quantity, plotArea, plotPalms);
        if (alt.ok) {
          line.altQuantity = alt.value;
          line.altQuantityUnit = `${unitNorm}_PER_PALM`;
        } else {
          line.missingInfo.push(`CONVERSION_REFUSED:${alt.reason}`);
        }
      } else {
        const alt = perPalmToPerHa(pq.quantity, plotArea, plotPalms);
        if (alt.ok) {
          line.altQuantity = alt.value;
          line.altQuantityUnit = `${unitNorm}_PER_HA`;
        } else {
          line.missingInfo.push(`CONVERSION_REFUSED:${alt.reason}`);
        }
      }
      lines.push(line);
    }
  } else if (eligibleRequirements.length > 0) {
    missingInfo.push("GROWTH_STAGE_MISSING");
  }

  // Rule-set version comes only from rules actually used (sorted, deterministic).
  const ruleSetVersion = computeRuleSetVersion(usedRules);
  const usedRuleIds = usedRules.map((r) => r.id).sort(cmpId);

  // ---- Stage 9: confidence (data-quality scale, never a bare %) -----------
  const confidenceReasons: string[] = [];
  let confidence: Confidence = "HIGH";
  if (criticalMissing.length > 0) {
    confidence = "LOW";
    for (const key of criticalMissing) confidenceReasons.push(`CRITICAL_MISSING:${key}`);
  }
  if (explanationOnly) {
    confidence = "LOW";
    confidenceReasons.push("EXPLANATION_ONLY_NO_VERIFIED_RULES_OR_REQUIREMENTS");
  }
  if (salinityFlagActive) {
    confidence = "LOW";
    confidenceReasons.push("SALINITY_FLAG_ACTIVE");
  }
  if (provisionalUsed) {
    confidence = "LOW";
    confidenceReasons.push("PROVISIONAL_RULE_OR_REQUIREMENT_USED");
  }
  if (criticalList.length === 0 && confidence === "HIGH") {
    confidence = "MEDIUM";
    confidenceReasons.push("CRITICAL_PARAMETERS_NOT_CONFIGURED");
  }
  if (confidence === "HIGH" && (snapshotHasEstimated(soil) || snapshotHasEstimated(water))) {
    confidence = "MEDIUM";
    confidenceReasons.push("ESTIMATED_OR_ASSUMED_INPUT");
  }

  const finalizedLines = lines.map((line) => {
    const lineProvisional =
      line.warnings.includes("PROVISIONAL_RULE") ||
      line.warnings.includes("PROVISIONAL_REQUIREMENT");
    const lineConfidence: Confidence = lineProvisional ? "LOW" : confidence;
    return { ...line, confidence: lineConfidence };
  });

  let finalConfidence = confidence;
  for (const line of finalizedLines) {
    if (confidenceRank(line.confidence) < confidenceRank(finalConfidence)) {
      finalConfidence = line.confidence;
    }
  }

  const preliminary = criticalMissing.length > 0 || explanationOnly;

  return {
    engineVersion: ENGINE_VERSION,
    ruleSetVersion,
    preliminary,
    confidence: finalConfidence,
    confidenceReasons: dedupe(confidenceReasons),
    requiresProfessionalValidation: salinityFlagActive,
    missingInfo: dedupe(missingInfo),
    warnings: dedupe(warnings),
    lines: finalizedLines,
    usedRuleIds,
    sar: {
      soil: soilSar.provenance,
      water: waterSar.provenance,
    },
  };
}
