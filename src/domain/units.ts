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
