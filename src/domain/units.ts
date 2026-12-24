// DesertFert 360 — nutrient/unit conversions (pure domain logic).
// Spec: docs/08-nutrient-conversions-and-tests.md
// This module contains stoichiometry only — no agronomic recommendations.

export class ValidationError extends Error {
  readonly code = "VALIDATION_ERROR";
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

function assertFiniteNonNegative(value: number, name: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new ValidationError(`${name} must be a finite number >= 0, got ${value}`);
  }
}

// Molar masses (g/mol): P = 30.973762, O = 15.999, K = 39.0983
// M(P2O5) = 141.942524  -> factor 141.942524 / (2*30.973762) = 2.29133490468481
// M(K2O)  = 94.1956     -> factor 94.1956 / (2*39.0983)     = 1.2045996884775
export const P_TO_P2O5 = 2.29133490468481;
export const P2O5_TO_P = 0.436426817378561;
export const K_TO_K2O = 1.2045996884775;
export const K2O_TO_K = 0.830151302183966;

export function pToP2o5(p: number): number {
  assertFiniteNonNegative(p, "P");
  return p * P_TO_P2O5;
}

export function p2o5ToP(p2o5: number): number {
  assertFiniteNonNegative(p2o5, "P2O5");
  return p2o5 * P2O5_TO_P;
}

export function kToK2o(k: number): number {
  assertFiniteNonNegative(k, "K");
  return k * K_TO_K2O;
}

export function k2oToK(k2o: number): number {
  assertFiniteNonNegative(k2o, "K2O");
  return k2o * K2O_TO_K;
}

/**
 * Product quantity from a nutrient requirement, same nutrient form after
 * any P<->P2O5 / K<->K2O alignment done by the caller/engine.
 * declaredPct must be in (0, 100]; 0 or null is an explicit error/result,
 * never Infinity or 0. Returned as { ok:false } so the engine can explain
 * "no declared nutrient" instead of crashing a whole plan.
 */
export type ProductQuantityResult =
  | { ok: true; quantity: number }
  | { ok: false; reason: "NO_DECLARED_NUTRIENT" | "INVALID_PERCENT" };

export function productQuantity(
  requiredAmount: number,
  declaredPct: number | null | undefined,
): ProductQuantityResult {
  assertFiniteNonNegative(requiredAmount, "requiredAmount");
  if (declaredPct === null || declaredPct === undefined || declaredPct === 0) {
    return { ok: false, reason: "NO_DECLARED_NUTRIENT" };
  }
  if (!Number.isFinite(declaredPct) || declaredPct < 0 || declaredPct > 100) {
    return { ok: false, reason: "INVALID_PERCENT" };
  }
  return { ok: true, quantity: requiredAmount / (declaredPct / 100) };
}

// Equivalent weights (mg/meq) for mg/L -> mmolc/L conversions, used only
// when the lab-reported unit is recorded. mg/L / equivWeight = mmolc/L.
export const EQUIVALENT_WEIGHTS = {
  CA: 20.04, // Ca2+
  MG: 12.15, // Mg2+
  NA: 22.99, // Na+
} as const;

/**
 * SAR = [Na] / sqrt(([Ca] + [Mg]) / 2), all in mmolc/L (docs/08 §3).
 * Returns null (not computed) unless all three inputs are present numbers.
 * Callers must ensure units are mmolc/L and record provenance.
 */
export function computeSarMmolc(
  na: number | null | undefined,
  ca: number | null | undefined,
  mg: number | null | undefined,
): number | null {
  if (na == null || ca == null || mg == null) return null;
  assertFiniteNonNegative(na, "Na");
  assertFiniteNonNegative(ca, "Ca");
  assertFiniteNonNegative(mg, "Mg");
  const denominator = Math.sqrt((ca + mg) / 2);
  if (denominator === 0) return null;
  return na / denominator;
}

// ---------------------------------------------------------------------------
// C8 — nutrient form alignment (docs/08 §2, §4)
// ---------------------------------------------------------------------------
// Convert an amount or percentage between elemental and oxide forms before
// product quantity arithmetic. N is elemental in both, so only identity is
// allowed for N. Unsupported pairs throw (never guessed).
export type NutrientForm = "N" | "P" | "P2O5" | "K" | "K2O";

export function alignNutrientAmount(
  amount: number,
  fromForm: NutrientForm,
  toForm: NutrientForm,
): number {
  assertFiniteNonNegative(amount, "amount");
  if (fromForm === toForm) return amount;
  if ((fromForm === "P" || fromForm === "P2O5") && (toForm === "P" || toForm === "P2O5")) {
    return fromForm === "P" ? pToP2o5(amount) : p2o5ToP(amount);
  }
  if ((fromForm === "K" || fromForm === "K2O") && (toForm === "K" || toForm === "K2O")) {
    return fromForm === "K" ? kToK2o(amount) : k2oToK(amount);
  }
  throw new ValidationError(`No nutrient conversion from ${fromForm} to ${toForm}`);
}

// ---------------------------------------------------------------------------
// C9 — per-hectare <-> per-palm conversion using the plot's RECORDED area and
// palm count (docs/08 §2, §4). No default density is ever assumed; missing or
// invalid plot data returns an explicit refusal with a reason.
// ---------------------------------------------------------------------------
export type BasisConversionResult =
  | { ok: true; value: number }
  | {
      ok: false;
      reason: "MISSING_AREA" | "MISSING_PALM_COUNT" | "INVALID_AREA" | "INVALID_PALM_COUNT";
    };

type PlotBasisCheck =
  | { ok: false; reason: "MISSING_AREA" | "MISSING_PALM_COUNT" | "INVALID_AREA" | "INVALID_PALM_COUNT" }
  | { ok: true; areaHa: number; palmCount: number };

function checkPlotBasis(
  amount: number,
  amountName: string,
  areaHa: number | null | undefined,
  palmCount: number | null | undefined,
): PlotBasisCheck {
  assertFiniteNonNegative(amount, amountName);
  if (areaHa === null || areaHa === undefined) return { ok: false, reason: "MISSING_AREA" };
  if (palmCount === null || palmCount === undefined) return { ok: false, reason: "MISSING_PALM_COUNT" };
  if (!Number.isFinite(areaHa) || areaHa <= 0) return { ok: false, reason: "INVALID_AREA" };
  if (!Number.isFinite(palmCount) || palmCount <= 0) return { ok: false, reason: "INVALID_PALM_COUNT" };
  return { ok: true, areaHa, palmCount };
}

export function perHaToPerPalm(
  amountPerHa: number,
  areaHa: number | null | undefined,
  palmCount: number | null | undefined,
): BasisConversionResult {
  const check = checkPlotBasis(amountPerHa, "amountPerHa", areaHa, palmCount);
  if (!check.ok) return check;
  return { ok: true, value: (amountPerHa * check.areaHa) / check.palmCount };
}

export function perPalmToPerHa(
  amountPerPalm: number,
  areaHa: number | null | undefined,
  palmCount: number | null | undefined,
): BasisConversionResult {
  const check = checkPlotBasis(amountPerPalm, "amountPerPalm", areaHa, palmCount);
  if (!check.ok) return check;
  return { ok: true, value: (amountPerPalm * check.palmCount) / check.areaHa };
}

// ---------------------------------------------------------------------------
// C11 — unit-guarded SAR entry point (docs/08 §3, §4).
// Computes only when Na, Ca and Mg are present and each is in a compatible
// unit: mmolc/L or meq/L directly, or mg/L with the recorded equivalent
// weight (doc 08 constants). Any other unit is refused with a reason.
// ---------------------------------------------------------------------------
export interface SarUnitInput {
  value: number | null | undefined;
  unit: string | null | undefined;
  status?: string | null;
}

export interface SarIonProvenance {
  ion: "Na" | "Ca" | "Mg";
  value: number;
  unit: string;
  mmolc: number;
  conversion: "NONE_MMOLC" | "NONE_MEQ" | "MG_L_TO_MMOLC";
  equivalentWeight: number | null;
}

export type SarUnitResult =
  | { ok: true; value: number; status: "MEASURED" | "ESTIMATED"; inputs: SarIonProvenance[] }
  | {
      ok: false;
      reason: "MISSING_ION" | "INCOMPATIBLE_UNITS" | "ZERO_DIVISOR";
      ions: string[];
    };

export function sarInputToMmolc(
  ion: "NA" | "CA" | "MG",
  value: number,
  unit: string | null | undefined,
): number | null {
  if (!unit) return null;
  if (unit === "mmolc/L" || unit === "meq/L") return value;
  if (unit === "mg/L") return value / EQUIVALENT_WEIGHTS[ion];
  return null;
}

export function computeSarWithUnits(
  na: SarUnitInput,
  ca: SarUnitInput,
  mg: SarUnitInput,
): SarUnitResult {
  const inputs: Array<[string, "NA" | "CA" | "MG", SarUnitInput]> = [
    ["Na", "NA", na],
    ["Ca", "CA", ca],
    ["Mg", "MG", mg],
  ];
  const missing: string[] = [];
  for (const [name, , input] of inputs) {
    if (input.value === null || input.value === undefined || input.status === "MISSING") {
      missing.push(name);
      continue;
    }
    assertFiniteNonNegative(input.value, name);
  }
  if (missing.length > 0) return { ok: false, reason: "MISSING_ION", ions: missing };

  const incompatible: string[] = [];
  const mmolc: Record<string, number> = {};
  const provenance: SarIonProvenance[] = [];
  for (const [name, key, input] of inputs) {
    const converted = sarInputToMmolc(key, input.value as number, input.unit);
    if (converted === null) {
      incompatible.push(name);
      continue;
    }
    mmolc[name] = converted;
    const unit = input.unit as string;
    provenance.push({
      ion: name as SarIonProvenance["ion"],
      value: input.value as number,
      unit,
      mmolc: converted,
      conversion:
        unit === "mg/L" ? "MG_L_TO_MMOLC" : unit === "meq/L" ? "NONE_MEQ" : "NONE_MMOLC",
      equivalentWeight: unit === "mg/L" ? EQUIVALENT_WEIGHTS[key] : null,
    });
  }
  if (incompatible.length > 0) return { ok: false, reason: "INCOMPATIBLE_UNITS", ions: incompatible };

  const value = computeSarMmolc(mmolc.Na, mmolc.Ca, mmolc.Mg);
  if (value === null) return { ok: false, reason: "ZERO_DIVISOR", ions: ["Ca", "Mg"] };

  const allMeasured = inputs.every(
    ([, , input]) => input.status === null || input.status === undefined || input.status === "MEASURED",
  );
  return { ok: true, value, status: allMeasured ? "MEASURED" : "ESTIMATED", inputs: provenance };
}
