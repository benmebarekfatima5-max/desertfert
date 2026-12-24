import { describe, expect, it } from "vitest";
import {
  ValidationError,
  alignNutrientAmount,
  computeSarMmolc,
  computeSarWithUnits,
  k2oToK,
  kToK2o,
  p2o5ToP,
  perHaToPerPalm,
  perPalmToPerHa,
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

describe("C8 nutrient form alignment (docs/08 §2, §4)", () => {
  it("P <-> P2O5 and K <-> K2O match the unit conversion factors", () => {
    closeTo(alignNutrientAmount(10, "P", "P2O5"), pToP2o5(10));
    closeTo(alignNutrientAmount(10, "P2O5", "P"), p2o5ToP(10));
    closeTo(alignNutrientAmount(10, "K", "K2O"), kToK2o(10));
    closeTo(alignNutrientAmount(10, "K2O", "K"), k2oToK(10));
    closeTo(alignNutrientAmount(0.1, "P", "P2O5"), pToP2o5(0.1));
  });

  it("same form is identity, including N", () => {
    expect(alignNutrientAmount(12.5, "P2O5", "P2O5")).toBe(12.5);
    expect(alignNutrientAmount(12.5, "K2O", "K2O")).toBe(12.5);
    expect(alignNutrientAmount(12.5, "N", "N")).toBe(12.5);
  });

  it("round-trip alignment returns the original amount", () => {
    for (const v of [0, 0.001, 12.5, 100]) {
      closeTo(alignNutrientAmount(alignNutrientAmount(v, "P", "P2O5"), "P2O5", "P"), v);
      closeTo(alignNutrientAmount(alignNutrientAmount(v, "K", "K2O"), "K2O", "K"), v);
    }
  });

  it("quantity after alignment equals direct common-form arithmetic (C8 fixture)", () => {
    // Synthetic fixture: requirement 10 kg P, product declares 46% P2O5.
    const aligned = alignNutrientAmount(10, "P", "P2O5");
    const r = productQuantity(aligned, 46);
    expect(r.ok).toBe(true);
    if (r.ok) closeTo(r.quantity, pToP2o5(10) / 0.46);
  });

  it("unsupported forms and invalid amounts are rejected", () => {
    expect(() => alignNutrientAmount(10, "N", "P2O5")).toThrow(ValidationError);
    expect(() => alignNutrientAmount(10, "P", "K2O")).toThrow(ValidationError);
    expect(() => alignNutrientAmount(-1, "P", "P2O5")).toThrow(ValidationError);
    expect(() => alignNutrientAmount(Number.NaN, "P", "P2O5")).toThrow(ValidationError);
  });
});

describe("C9 per-ha <-> per-palm conversion (docs/08 §2, §4)", () => {
  it("uses recorded area and palm count in both directions", () => {
    const a = perHaToPerPalm(100, 2, 50);
    expect(a).toEqual({ ok: true, value: 4 });
    const b = perPalmToPerHa(4, 2, 50);
    expect(b).toEqual({ ok: true, value: 100 });
    const c = perHaToPerPalm(12.5, 2, 50);
    expect(c.ok).toBe(true);
    if (c.ok) closeTo(c.value, 0.5);
  });

  it("round-trip per-ha -> per-palm -> per-ha is identity", () => {
    for (const v of [0, 0.25, 12.5, 100]) {
      const p = perHaToPerPalm(v, 3.5, 120);
      expect(p.ok).toBe(true);
      if (p.ok) {
        const back = perPalmToPerHa(p.value, 3.5, 120);
        expect(back.ok).toBe(true);
        if (back.ok) closeTo(back.value, v);
      }
    }
  });

  it("missing area or palm count is refused with a reason", () => {
    expect(perHaToPerPalm(100, null, 50)).toEqual({ ok: false, reason: "MISSING_AREA" });
    expect(perHaToPerPalm(100, undefined, 50)).toEqual({ ok: false, reason: "MISSING_AREA" });
    expect(perHaToPerPalm(100, 2, null)).toEqual({ ok: false, reason: "MISSING_PALM_COUNT" });
    expect(perPalmToPerHa(4, null, 50)).toEqual({ ok: false, reason: "MISSING_AREA" });
    expect(perPalmToPerHa(4, 2, undefined)).toEqual({ ok: false, reason: "MISSING_PALM_COUNT" });
  });

  it("zero or negative plot values are invalid and refused", () => {
    expect(perHaToPerPalm(100, 0, 50)).toEqual({ ok: false, reason: "INVALID_AREA" });
    expect(perHaToPerPalm(100, -2, 50)).toEqual({ ok: false, reason: "INVALID_AREA" });
    expect(perHaToPerPalm(100, 2, 0)).toEqual({ ok: false, reason: "INVALID_PALM_COUNT" });
    expect(perHaToPerPalm(100, 2, -5)).toEqual({ ok: false, reason: "INVALID_PALM_COUNT" });
    expect(perPalmToPerHa(4, 0, 50)).toEqual({ ok: false, reason: "INVALID_AREA" });
    expect(perPalmToPerHa(4, 2, 0)).toEqual({ ok: false, reason: "INVALID_PALM_COUNT" });
    expect(perHaToPerPalm(100, Number.NaN, 50)).toEqual({ ok: false, reason: "INVALID_AREA" });
    expect(perHaToPerPalm(100, 2, Number.POSITIVE_INFINITY)).toEqual({
      ok: false,
      reason: "INVALID_PALM_COUNT",
    });
  });

  it("negative or non-finite amounts throw ValidationError", () => {
    expect(() => perHaToPerPalm(-1, 2, 50)).toThrow(ValidationError);
    expect(() => perPalmToPerHa(Number.NaN, 2, 50)).toThrow(ValidationError);
  });
});

describe("C11 SAR unit guard (docs/08 §3, §4)", () => {
  it("accepts mmolc/L, meq/L and mg/L and gives 10/sqrt(3) for the fixture", () => {
    const mmolc = computeSarWithUnits(
      { value: 10, unit: "mmolc/L", status: "MEASURED" },
      { value: 4, unit: "mmolc/L", status: "MEASURED" },
      { value: 2, unit: "mmolc/L", status: "MEASURED" },
    );
    expect(mmolc.ok).toBe(true);
    if (mmolc.ok) {
      closeTo(mmolc.value, 5.773502691896258);
      expect(mmolc.status).toBe("MEASURED");
    }

    // Same concentrations given in mg/L: Na 10*22.99, Ca 4*20.04, Mg 2*12.15.
    const mg = computeSarWithUnits(
      { value: 229.9, unit: "mg/L", status: "MEASURED" },
      { value: 80.16, unit: "mg/L", status: "MEASURED" },
      { value: 24.3, unit: "mg/L", status: "MEASURED" },
    );
    expect(mg.ok).toBe(true);
    if (mg.ok) {
      closeTo(mg.value, 5.773502691896258);
      expect(mg.status).toBe("MEASURED");
      expect(mg.inputs).toHaveLength(3);
      for (const p of mg.inputs) {
        expect(p.unit).toBe("mg/L");
        expect(p.conversion).toBe("MG_L_TO_MMOLC");
        expect(p.equivalentWeight).not.toBeNull();
      }
      const na = mg.inputs.find((p) => p.ion === "Na");
      closeTo(na?.mmolc ?? NaN, 10);
    }

    const meq = computeSarWithUnits(
      { value: 10, unit: "meq/L" },
      { value: 4, unit: "mmolc/L" },
      { value: 2, unit: "meq/L" },
    );
    expect(meq.ok).toBe(true);
    if (meq.ok) closeTo(meq.value, 5.773502691896258);
  });

  it("missing ion, missing unit or incompatible unit is refused with a reason", () => {
    const missing = computeSarWithUnits(
      { value: 10, unit: "mmolc/L", status: "MEASURED" },
      { value: null, unit: "mmolc/L", status: "MISSING" },
      { value: 2, unit: "mmolc/L", status: "MEASURED" },
    );
    expect(missing).toEqual({ ok: false, reason: "MISSING_ION", ions: ["Ca"] });

    const noUnit = computeSarWithUnits(
      { value: 10, unit: null, status: "MEASURED" },
      { value: 4, unit: "mmolc/L", status: "MEASURED" },
      { value: 2, unit: "mmolc/L", status: "MEASURED" },
    );
    expect(noUnit).toEqual({ ok: false, reason: "INCOMPATIBLE_UNITS", ions: ["Na"] });

    const wrongUnit = computeSarWithUnits(
      { value: 10, unit: "mmolc/L", status: "MEASURED" },
      { value: 4, unit: "mmolc/L", status: "MEASURED" },
      { value: 2, unit: "ppm", status: "MEASURED" },
    );
    expect(wrongUnit).toEqual({ ok: false, reason: "INCOMPATIBLE_UNITS", ions: ["Mg"] });
  });

  it("zero divisor and invalid values are refused", () => {
    const zero = computeSarWithUnits(
      { value: 10, unit: "mmolc/L", status: "MEASURED" },
      { value: 0, unit: "mmolc/L", status: "MEASURED" },
      { value: 0, unit: "mmolc/L", status: "MEASURED" },
    );
    expect(zero).toEqual({ ok: false, reason: "ZERO_DIVISOR", ions: ["Ca", "Mg"] });

    expect(() =>
      computeSarWithUnits(
        { value: -1, unit: "mmolc/L", status: "MEASURED" },
        { value: 4, unit: "mmolc/L", status: "MEASURED" },
        { value: 2, unit: "mmolc/L", status: "MEASURED" },
      ),
    ).toThrow(ValidationError);
    expect(() =>
      computeSarWithUnits(
        { value: 10, unit: "mmolc/L", status: "MEASURED" },
        { value: Number.NaN, unit: "mmolc/L", status: "MEASURED" },
        { value: 2, unit: "mmolc/L", status: "MEASURED" },
      ),
    ).toThrow(ValidationError);
    expect(() =>
      computeSarWithUnits(
        { value: 10, unit: "mmolc/L", status: "MEASURED" },
        { value: 4, unit: "mmolc/L", status: "MEASURED" },
        { value: Number.POSITIVE_INFINITY, unit: "mmolc/L", status: "MEASURED" },
      ),
    ).toThrow(ValidationError);
  });

  it("estimated input marks the computed SAR as ESTIMATED", () => {
    const est = computeSarWithUnits(
      { value: 10, unit: "mmolc/L", status: "MEASURED" },
      { value: 4, unit: "mmolc/L", status: "ESTIMATED" },
      { value: 2, unit: "mmolc/L", status: "MEASURED" },
    );
    expect(est.ok).toBe(true);
    if (est.ok) {
      expect(est.status).toBe("ESTIMATED");
      closeTo(est.value, 5.773502691896258);
    }
  });
});
