import { describe, expect, it } from "vitest";
import {
  ValidationError,
  computeSarMmolc,
  k2oToK,
  kToK2o,
  p2o5ToP,
  pToP2o5,
  productQuantity,
} from "./units";

// Spec: docs/08 §4 — synthetic fixtures only, tolerance 1e-9 relative.
function closeTo(actual: number, expected: number) {
  const rel = Math.abs(actual - expected) / Math.max(1, Math.abs(expected));
  expect(rel).toBeLessThanOrEqual(1e-9);
}

describe("elemental <-> oxide conversions", () => {
  it("C1 pToP2o5(1)", () => closeTo(pToP2o5(1), 2.29133490468481));
  it("C2 p2o5ToP round-trip", () => closeTo(p2o5ToP(2.29133490468481), 1));
  it("C3 k conversions", () => {
    closeTo(kToK2o(1), 1.2045996884775);
    closeTo(k2oToK(1), 0.830151302183966);
  });
  it("C4 round-trips P and K", () => {
    for (const v of [0, 0.001, 12.5, 100]) {
      closeTo(p2o5ToP(pToP2o5(v)), v);
      closeTo(k2oToK(kToK2o(v)), v);
    }
  });
  it("C5 invalid inputs throw", () => {
    expect(() => pToP2o5(-1)).toThrow(ValidationError);
    expect(() => p2o5ToP(Number.NaN)).toThrow(ValidationError);
    expect(() => kToK2o(Number.POSITIVE_INFINITY)).toThrow(ValidationError);
    expect(() => k2oToK(-0.5)).toThrow(ValidationError);
  });
});

describe("product quantity (abstract fixture, docs/08 C6-C7)", () => {
  it("C6 required 10 at 46% declared -> 21.739...", () => {
    const r = productQuantity(10, 46);
    expect(r.ok).toBe(true);
    if (r.ok) closeTo(r.quantity, 21.7391304347826);
  });
  it("C7 zero/null percent -> NO_DECLARED_NUTRIENT, never Infinity", () => {
    expect(productQuantity(10, 0)).toEqual({ ok: false, reason: "NO_DECLARED_NUTRIENT" });
    expect(productQuantity(10, null)).toEqual({ ok: false, reason: "NO_DECLARED_NUTRIENT" });
    expect(productQuantity(10, undefined)).toEqual({ ok: false, reason: "NO_DECLARED_NUTRIENT" });
  });
  it("invalid percent >100 rejected", () => {
    expect(productQuantity(10, 101)).toEqual({ ok: false, reason: "INVALID_PERCENT" });
  });
});

describe("SAR (synthetic fixture, docs/08 C10-C11)", () => {
  it("C10 Na=10 Ca=4 Mg=2 mmolc/L -> 10/sqrt(3)", () => {
    const sar = computeSarMmolc(10, 4, 2);
    expect(sar).not.toBeNull();
    closeTo(sar as number, 5.773502691896258);
  });
  it("C11 missing input -> null (not computed)", () => {
    expect(computeSarMmolc(null, 4, 2)).toBeNull();
    expect(computeSarMmolc(10, undefined, 2)).toBeNull();
    expect(computeSarMmolc(10, 0, 0)).toBeNull();
  });
});
