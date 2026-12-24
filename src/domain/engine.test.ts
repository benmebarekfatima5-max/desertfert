import { describe, expect, it } from "vitest";
import {
  ENGINE_VERSION,
  computeRuleSetVersion,
  runEngine,
  type EngineFertilizer,
  type EngineRequirement,
  type EngineRule,
  type KnowledgeSnapshot,
  type PlanRequest,
} from "./engine";
import { pToP2o5, productQuantity } from "./units";

// ===========================================================================
// ALL values below are SYNTHETIC TEST FIXTURES. They are not agronomic data,
// not verified production knowledge, and are never stored in any database.
// ===========================================================================

const MODULE = "fixture_crop_module";
const STAGE = "fixture_stage";
const CRITICAL = ["SOIL_EC_E", "SOIL_PH"];

function baseRequest(overrides: Partial<PlanRequest> = {}): PlanRequest {
  return {
    asOf: "2026-12-24",
    cropModuleId: MODULE,
    cultivarId: null,
    growthStage: STAGE,
    expectedYield: null,
    plot: { areaHa: 2, palmCount: 50, soilTextureClass: null, irrigationMethod: "DRIP" },
    soilAnalysis: {
      ecE: { value: 2, unit: "dS/m", status: "MEASURED" },
      ph: { value: 8, unit: "pH", status: "MEASURED" },
      availableP: { value: 10, unit: "mg/kg", status: "MEASURED" },
    },
    waterAnalysis: {
      ecW: { value: 1, unit: "dS/m", status: "MEASURED" },
      ph: { value: 7.5, unit: "pH", status: "MEASURED" },
    },
    ...overrides,
  };
}

// Synthetic fixture requirement: 0.1 kg P per palm (exact single value).
const fixtureRequirement: EngineRequirement = {
  id: "req-fixture-p",
  cropModuleId: MODULE,
  cultivarId: null,
  growthStage: STAGE,
  nutrient: "P",
  minValue: 0.1,
  maxValue: 0.1,
  unit: "kg",
  basis: "PER_PALM",
  expectedYieldContext: null,
  verificationStatus: "VERIFIED_PUBLISHED",
  referenceIds: ["ref-fixture"],
};

// Synthetic fixture product: declares 46% P2O5 (abstract fixture value).
const fixtureProduct: EngineFertilizer = {
  id: "fert-fixture-p",
  commercialName: "Fixture product (test only)",
  verificationStatus: "VERIFIED",
  isActive: true,
  p2o5Pct: 46,
  percentageBasis: "MASS_PCT",
};

// Synthetic fixture salinity flag rule: synthetic threshold, test only.
const salinityFlagRule: EngineRule = {
  id: "rule-fixture-salinity-flag",
  code: "FIXTURE-SALINITY",
  cropModuleId: MODULE,
  nutrient: null,
  growthStage: null,
  parameter: "SOIL_EC_E",
  operator: "GTE",
  thresholdMin: 4,
  thresholdMax: null,
  unit: "dS/m",
  actionType: "FLAG",
  verificationStatus: "VERIFIED_PUBLISHED",
  isActive: true,
  ruleVersion: 1,
  titleEn: "Synthetic salinity flag (fixture only)",
  titleAr: "علم ملوحة اصطناعي (اختبار فقط)",
  referenceIds: ["ref-fixture"],
};

function knowledge(overrides: Partial<KnowledgeSnapshot> = {}): KnowledgeSnapshot {
  return {
    rules: [],
    requirements: [],
    fertilizers: [],
    criticalParameters: CRITICAL,
    ...overrides,
  };
}

function requirementLine(plan: ReturnType<typeof runEngine>) {
  const line = plan.lines.find((l) => l.kind === "REQUIREMENT");
  if (!line) throw new Error("expected a REQUIREMENT line");
  return line;
}

// ---------------------------------------------------------------------------

describe("E1 — empty rule registry", () => {
  it("returns a preliminary plan, zero quantities and missing info", () => {
    const plan = runEngine(baseRequest(), knowledge());
    expect(plan.preliminary).toBe(true);
    expect(plan.confidence).toBe("LOW");
    expect(plan.lines).toHaveLength(0);
    expect(plan.lines.every((l) => l.quantity === null)).toBe(true);
    expect(plan.missingInfo).toContain("NO_VERIFIED_RULES_FOR_MODULE");
    expect(plan.missingInfo).toContain("NO_VERIFIED_REQUIREMENTS_FOR_MODULE");
    expect(plan.missingInfo).toContain("NO_VERIFIED_FERTILIZERS");
    expect(plan.confidenceReasons).toContain(
      "EXPLANATION_ONLY_NO_VERIFIED_RULES_OR_REQUIREMENTS",
    );
    expect(plan.engineVersion).toBe(ENGINE_VERSION);
  });

  it("with no analyses at all, lists the requested analyses and stays preliminary", () => {
    const plan = runEngine(
      baseRequest({ soilAnalysis: null, waterAnalysis: null }),
      knowledge(),
    );
    expect(plan.preliminary).toBe(true);
    expect(plan.lines).toHaveLength(0);
    expect(plan.missingInfo).toContain("SOIL_ANALYSIS_NOT_PROVIDED");
    expect(plan.missingInfo).toContain("WATER_ANALYSIS_NOT_PROVIDED");
  });
});

describe("E2 — critical parameter missing", () => {
  it("sets preliminary status and LOW confidence with the missing parameter named", () => {
    const request = baseRequest({
      soilAnalysis: {
        ecE: { value: null, unit: "dS/m", status: "MISSING" },
        ph: { value: 8, unit: "pH", status: "MEASURED" },
      },
    });
    // Use fixture requirement + product so the plan is not explanation-only.
    const plan = runEngine(
      request,
      knowledge({ requirements: [fixtureRequirement], fertilizers: [fixtureProduct] }),
    );
    expect(plan.preliminary).toBe(true);
    expect(plan.confidence).toBe("LOW");
    expect(plan.confidenceReasons).toContain("CRITICAL_MISSING:SOIL_EC_E");
    expect(plan.missingInfo).toContain("CRITICAL_MISSING:SOIL_EC_E");
    expect(plan.missingInfo).not.toContain("CRITICAL_MISSING:SOIL_PH");
    const line = requirementLine(plan);
    expect(line.confidence).toBe("LOW");
  });

  it("skips a rule whose parameter is missing and lists it as missing", () => {
    const phRule: EngineRule = {
      ...salinityFlagRule,
      id: "rule-fixture-ph",
      code: "FIXTURE-PH",
      parameter: "SOIL_PH",
      operator: "LT",
      thresholdMin: 7,
      thresholdMax: null,
      unit: "pH",
      nutrient: null,
    };
    const request = baseRequest({
      soilAnalysis: {
        ecE: { value: 2, unit: "dS/m", status: "MEASURED" },
        ph: { value: null, unit: "pH", status: "MISSING" },
      },
    });
    const plan = runEngine(
      request,
      knowledge({ rules: [phRule], requirements: [fixtureRequirement], fertilizers: [fixtureProduct] }),
    );
    expect(plan.lines.some((l) => l.ruleId === "rule-fixture-ph")).toBe(false);
    expect(plan.missingInfo).toContain("MISSING_FOR_RULE:rule-fixture-ph:SOIL_PH:MISSING");
  });

  it("does not hard-code a critical list: no list means criticality is not judged", () => {
    const request = baseRequest({
      soilAnalysis: {
        ecE: { value: null, unit: "dS/m", status: "MISSING" },
        ph: { value: 8, unit: "pH", status: "MEASURED" },
      },
    });
    const plan = runEngine(
      request,
      knowledge({ requirements: [fixtureRequirement], fertilizers: [fixtureProduct], criticalParameters: undefined }),
    );
    expect(plan.missingInfo).toContain("CRITICAL_PARAMETERS_NOT_CONFIGURED");
    expect(plan.missingInfo).not.toContain("CRITICAL_MISSING:SOIL_EC_E");
    expect(plan.confidence).toBe("MEDIUM");
    expect(plan.confidenceReasons).toContain("CRITICAL_PARAMETERS_NOT_CONFIGURED");
  });
});

describe("E3 — UNVERIFIED rule/product fixtures are ignored", () => {
  it("emits no quantity and ignores the unverified flag rule", () => {
    const unverifiedRule: EngineRule = {
      ...salinityFlagRule,
      id: "rule-fixture-unverified",
      verificationStatus: "UNVERIFIED",
    };
    const unverifiedProduct: EngineFertilizer = {
      ...fixtureProduct,
      id: "fert-fixture-unverified",
      verificationStatus: "UNVERIFIED",
    };
    const request = baseRequest({
      soilAnalysis: {
        ecE: { value: 8, unit: "dS/m", status: "MEASURED" },
        ph: { value: 8, unit: "pH", status: "MEASURED" },
      },
    });
    const plan = runEngine(
      request,
      knowledge({
        rules: [unverifiedRule],
        requirements: [fixtureRequirement],
        fertilizers: [unverifiedProduct],
      }),
    );
    expect(plan.lines.some((l) => l.kind === "FLAG")).toBe(false);
    expect(plan.requiresProfessionalValidation).toBe(false);
    expect(plan.usedRuleIds).toHaveLength(0);
    expect(plan.missingInfo).toContain("NO_VERIFIED_RULES_FOR_MODULE");
    expect(plan.missingInfo).toContain("NO_VERIFIED_FERTILIZERS");

    const line = requirementLine(plan);
    expect(line.quantity).toBeNull();
    expect(line.fertilizerId).toBeNull();
    expect(line.warnings).toContain("NO_VERIFIED_PRODUCT");
    expect(plan.lines.every((l) => l.quantity === null)).toBe(true);
  });

  it("also ignores inactive verified records", () => {
    const inactiveRule: EngineRule = { ...salinityFlagRule, id: "rule-fixture-inactive", isActive: false };
    const inactiveProduct: EngineFertilizer = { ...fixtureProduct, id: "fert-inactive", isActive: false };
    const request = baseRequest({
      soilAnalysis: {
        ecE: { value: 8, unit: "dS/m", status: "MEASURED" },
        ph: { value: 8, unit: "pH", status: "MEASURED" },
      },
    });
    const plan = runEngine(
      request,
      knowledge({ rules: [inactiveRule], requirements: [fixtureRequirement], fertilizers: [inactiveProduct] }),
    );
    expect(plan.lines.some((l) => l.kind === "FLAG")).toBe(false);
    expect(requirementLine(plan).quantity).toBeNull();
  });
});

describe("E4 — salinity FLAG fixture", () => {
  it("requires professional validation and does not increase any quantity", () => {
    const request = baseRequest({
      soilAnalysis: {
        ecE: { value: 8, unit: "dS/m", status: "MEASURED" },
        ph: { value: 8, unit: "pH", status: "MEASURED" },
      },
    });
    const base = runEngine(
      request,
      knowledge({ rules: [], requirements: [fixtureRequirement], fertilizers: [fixtureProduct] }),
    );
    const flagged = runEngine(
      request,
      knowledge({ rules: [salinityFlagRule], requirements: [fixtureRequirement], fertilizers: [fixtureProduct] }),
    );

    const baseLine = requirementLine(base);
    const flaggedLine = requirementLine(flagged);
    expect(base.requiresProfessionalValidation).toBe(false);
    expect(flagged.requiresProfessionalValidation).toBe(true);
    expect(baseLine.quantity).toBeGreaterThan(0);
    expect(flaggedLine.quantity).toBe(baseLine.quantity);
    expect(flaggedLine.quantity as number).toBeLessThanOrEqual(baseLine.quantity as number);
    expect(flagged.confidence).toBe("LOW");
    expect(flagged.confidenceReasons).toContain("SALINITY_FLAG_ACTIVE");
    expect(flagged.warnings).toContain("SALINITY_FLAG_REQUIRES_PROFESSIONAL_VALIDATION");

    const flagLine = flagged.lines.find((l) => l.kind === "FLAG");
    expect(flagLine).toBeDefined();
    expect(flagLine?.ruleId).toBe(salinityFlagRule.id);
    expect(flagLine?.referenceIds).toEqual(["ref-fixture"]);
    expect(flagLine?.warnings).toContain("SALINITY_FLAG_REQUIRES_PROFESSIONAL_VALIDATION");
    // Only the flag line was used, so it is the only rule in the version hash.
    expect(flagged.usedRuleIds).toEqual([salinityFlagRule.id]);
  });
});

describe("E5 — determinism", () => {
  it("same snapshot in gives identical plan JSON out", () => {
    const request = baseRequest({
      soilAnalysis: {
        ecE: { value: 8, unit: "dS/m", status: "MEASURED" },
        ph: { value: 8, unit: "pH", status: "MEASURED" },
      },
    });
    const k = knowledge({
      rules: [salinityFlagRule],
      requirements: [fixtureRequirement],
      fertilizers: [fixtureProduct],
    });
    const a = runEngine(request, k);
    const b = runEngine(request, k);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));

    // Input objects are not mutated.
    expect(k.rules).toHaveLength(1);
    expect(k.requirements).toHaveLength(1);
    expect(request.plot.areaHa).toBe(2);
  });

  it("rule-set version is stable, sorted, and changes with used rules only", () => {
    const empty1 = computeRuleSetVersion([]);
    const empty2 = computeRuleSetVersion([]);
    expect(empty1).toBe(empty2);
    expect(empty1).toMatch(/^rs1-[0-9a-f]{16}$/);

    const a = computeRuleSetVersion([
      { id: "r-b", ruleVersion: 2 },
      { id: "r-a", ruleVersion: 1 },
    ]);
    const b = computeRuleSetVersion([
      { id: "r-a", ruleVersion: 1 },
      { id: "r-b", ruleVersion: 2 },
    ]);
    expect(a).toBe(b);
    const changed = computeRuleSetVersion([
      { id: "r-a", ruleVersion: 1 },
      { id: "r-b", ruleVersion: 3 },
    ]);
    expect(changed).not.toBe(a);
    expect(a).not.toBe(empty1);
  });

  it("unused eligible rules do not enter the rule-set version", () => {
    const unmatchedRule: EngineRule = {
      ...salinityFlagRule,
      id: "rule-fixture-other",
      // Does not match the fixture ECe value (8 < 9).
      thresholdMin: 9,
    };
    const request = baseRequest({
      soilAnalysis: {
        ecE: { value: 8, unit: "dS/m", status: "MEASURED" },
        ph: { value: 8, unit: "pH", status: "MEASURED" },
      },
    });
    const plan = runEngine(
      request,
      knowledge({
        rules: [salinityFlagRule, unmatchedRule],
        requirements: [fixtureRequirement],
        fertilizers: [fixtureProduct],
      }),
    );
    expect(plan.usedRuleIds).toEqual([salinityFlagRule.id]);
    expect(plan.ruleSetVersion).toBe(computeRuleSetVersion([salinityFlagRule]));
    expect(plan.ruleSetVersion).not.toBe(
      computeRuleSetVersion([salinityFlagRule, unmatchedRule]),
    );
  });
});

describe("C8 engine integration — form alignment and reported forms", () => {
  it("converts requirement P to product P2O5, records both forms, and computes the quantity", () => {
    const plan = runEngine(
      baseRequest(),
      knowledge({ requirements: [fixtureRequirement], fertilizers: [fixtureProduct] }),
    );
    const line = requirementLine(plan);
    expect(line.nutrient).toBe("P");
    expect(line.nutrientForm).toBe("P2O5");
    expect(line.productDeclaredForm).toBe("P2O5");
    expect(line.fertilizerId).toBe(fixtureProduct.id);
    expect(line.quantityUnit).toBe("KG_PER_PALM");
    expect(line.quantity).not.toBeNull();
    const expected = productQuantity(pToP2o5(0.1), 46);
    expect(expected.ok).toBe(true);
    if (expected.ok) {
      expect(line.quantity as number).toBeCloseTo(expected.quantity, 12);
    }
    // Per-ha alternative computed from recorded plot area and palm count.
    expect(line.altQuantityUnit).toBe("KG_PER_HA");
    expect(line.altQuantity as number).toBeCloseTo((line.quantity as number) * 50 / 2, 9);
  });

  it("refuses range requirements, unsupported nutrients, unsupported product bases and multiple products", () => {
    const rangeReq: EngineRequirement = { ...fixtureRequirement, id: "req-range", minValue: 0.1, maxValue: 0.2 };
    const rangePlan = runEngine(
      baseRequest(),
      knowledge({ requirements: [rangeReq], fertilizers: [fixtureProduct] }),
    );
    expect(requirementLine(rangePlan).quantity).toBeNull();
    expect(requirementLine(rangePlan).warnings).toContain("REQUIREMENT_RANGE_UNRESOLVED");

    const caReq: EngineRequirement = { ...fixtureRequirement, id: "req-ca", nutrient: "CA" };
    const caPlan = runEngine(
      baseRequest(),
      knowledge({ requirements: [caReq], fertilizers: [fixtureProduct] }),
    );
    expect(requirementLine(caPlan).quantity).toBeNull();
    expect(requirementLine(caPlan).warnings).toContain("UNSUPPORTED_NUTRIENT_FORM_NO_CONVERSION");

    const gPerLProduct: EngineFertilizer = {
      ...fixtureProduct,
      id: "fert-gpl",
      p2o5Pct: null,
      p2o5GPerL: 100,
      percentageBasis: "MASS_VOLUME",
    };
    const basisPlan = runEngine(
      baseRequest(),
      knowledge({ requirements: [fixtureRequirement], fertilizers: [gPerLProduct] }),
    );
    expect(requirementLine(basisPlan).quantity).toBeNull();
    expect(requirementLine(basisPlan).warnings).toContain("PRODUCT_BASIS_NOT_SUPPORTED");

    const secondProduct: EngineFertilizer = { ...fixtureProduct, id: "fert-fixture-p2" };
    const multiPlan = runEngine(
      baseRequest(),
      knowledge({ requirements: [fixtureRequirement], fertilizers: [fixtureProduct, secondProduct] }),
    );
    expect(requirementLine(multiPlan).quantity).toBeNull();
    expect(requirementLine(multiPlan).warnings).toContain("MULTIPLE_VERIFIED_PRODUCTS_NO_SELECTION_RULE");
  });
});

describe("C9 engine integration — basis conversion", () => {
  it("converts PER_HA requirement using recorded area and palm count", () => {
    const perHaReq: EngineRequirement = {
      ...fixtureRequirement,
      id: "req-p-perha",
      nutrient: "P2O5",
      minValue: 100,
      maxValue: 100,
      basis: "PER_HA",
    };
    const plan = runEngine(
      baseRequest(),
      knowledge({ requirements: [perHaReq], fertilizers: [fixtureProduct] }),
    );
    const line = requirementLine(plan);
    expect(line.quantityUnit).toBe("KG_PER_HA");
    expect(line.quantity as number).toBeCloseTo(100 / 0.46, 9);
    expect(line.altQuantityUnit).toBe("KG_PER_PALM");
    expect(line.altQuantity as number).toBeCloseTo((100 / 0.46) * 2 / 50, 9);
  });

  it("refuses the alternative figure when palmCount or area is missing", () => {
    const plan = runEngine(
      baseRequest({ plot: { areaHa: 2, palmCount: null, soilTextureClass: null, irrigationMethod: "DRIP" } }),
      knowledge({ requirements: [fixtureRequirement], fertilizers: [fixtureProduct] }),
    );
    const line = requirementLine(plan);
    expect(line.quantity).not.toBeNull();
    expect(line.altQuantity).toBeNull();
    expect(line.missingInfo).toContain("CONVERSION_REFUSED:MISSING_PALM_COUNT");
  });
});

describe("K — unsupported conditionJson and SAR provenance", () => {
  it("skips a rule with conditionJson instead of evaluating an undefined structure", () => {
    const conditionalRule: EngineRule = {
      ...salinityFlagRule,
      id: "rule-fixture-conditional",
      conditionJson: JSON.stringify({ soilTextureClass: "sandy" }),
    };
    const plan = runEngine(
      baseRequest({
        soilAnalysis: {
          ecE: { value: 8, unit: "dS/m", status: "MEASURED" },
          ph: { value: 8, unit: "pH", status: "MEASURED" },
        },
      }),
      knowledge({
        rules: [conditionalRule],
        requirements: [fixtureRequirement],
        fertilizers: [fixtureProduct],
      }),
    );
    expect(plan.lines.some((l) => l.ruleId === "rule-fixture-conditional")).toBe(false);
    expect(plan.usedRuleIds).toHaveLength(0);
    expect(plan.missingInfo).toContain("RULE_CONDITION_UNSUPPORTED:rule-fixture-conditional");
  });

  it("computes SAR from ions with provenance, and refuses mg/kg", () => {
    const request = baseRequest({
      soilAnalysis: {
        ecE: { value: 2, unit: "dS/m", status: "MEASURED" },
        ph: { value: 8, unit: "pH", status: "MEASURED" },
        sodium: { value: 10, unit: "mmolc/L", status: "MEASURED" },
        calcium: { value: 4, unit: "mmolc/L", status: "MEASURED" },
        magnesium: { value: 2, unit: "mmolc/L", status: "MEASURED" },
      },
    });
    const plan = runEngine(
      request,
      knowledge({ requirements: [fixtureRequirement], fertilizers: [fixtureProduct] }),
    );
    expect(plan.sar.soil.source).toBe("COMPUTED");
    expect(plan.sar.soil.status).toBe("MEASURED");
    expect(plan.sar.soil.reason).toBeNull();
    expect(plan.sar.soil.inputs).toHaveLength(3);
    expect(plan.sar.soil.value).toBeCloseTo(5.773502691896258, 12);

    const badUnitRequest = baseRequest({
      soilAnalysis: {
        ecE: { value: 2, unit: "dS/m", status: "MEASURED" },
        ph: { value: 8, unit: "pH", status: "MEASURED" },
        sodium: { value: 10, unit: "mg/kg", status: "MEASURED" },
        calcium: { value: 4, unit: "mmolc/L", status: "MEASURED" },
        magnesium: { value: 2, unit: "mmolc/L", status: "MEASURED" },
      },
    });
    const badPlan = runEngine(
      badUnitRequest,
      knowledge({ requirements: [fixtureRequirement], fertilizers: [fixtureProduct] }),
    );
    expect(badPlan.sar.soil.source).toBe("NONE");
    expect(badPlan.sar.soil.reason).toBe("SAR_INCOMPATIBLE_UNITS");
  });

  it("preserves a lab-reported SAR source and refuses SAR without a source", () => {
    const labRequest = baseRequest({
      soilAnalysis: {
        ecE: { value: 2, unit: "dS/m", status: "MEASURED" },
        ph: { value: 8, unit: "pH", status: "MEASURED" },
        sar: { value: 6, unit: "mmolc/L", status: "MEASURED", source: "LAB" },
      },
    });
    const labPlan = runEngine(
      labRequest,
      knowledge({ requirements: [fixtureRequirement], fertilizers: [fixtureProduct] }),
    );
    expect(labPlan.sar.soil.source).toBe("LAB");
    expect(labPlan.sar.soil.status).toBe("MEASURED");
    expect(labPlan.sar.soil.value).toBe(6);

    const noSourceRequest = baseRequest({
      soilAnalysis: {
        ecE: { value: 2, unit: "dS/m", status: "MEASURED" },
        ph: { value: 8, unit: "pH", status: "MEASURED" },
        sar: { value: 6, unit: "mmolc/L", status: "MEASURED", source: null },
      },
    });
    const noSourcePlan = runEngine(
      noSourceRequest,
      knowledge({ requirements: [fixtureRequirement], fertilizers: [fixtureProduct] }),
    );
    expect(noSourcePlan.sar.soil.source).toBe("NONE");
    expect(noSourcePlan.sar.soil.reason).toBe("SAR_SOURCE_MISSING");
  });
});
