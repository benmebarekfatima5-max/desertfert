import { execSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ruleSchema } from "@/lib/validation";

const TEST_DB = "file:./test-phase3d.db";
process.env.DATABASE_URL = TEST_DB;

let prisma: (typeof import("@/lib/db"))["prisma"];
let kb: typeof import("./knowledge.service");
let farmer: { id: string; role: string };
let admin: { id: string; role: string };
let fertilizerId = "";
let referenceId = "";
let ruleId = "";

beforeAll(async () => {
  const dbPath = path.join(__dirname, "..", "..", "prisma", "test-phase3d.db");
  if (existsSync(dbPath)) rmSync(dbPath, { force: true });
  execSync("npm.cmd run db:push -- --skip-generate", {
    cwd: path.join(__dirname, "..", ".."),
    env: { ...process.env, DATABASE_URL: TEST_DB },
    stdio: "pipe",
    timeout: 180_000,
  });
  prisma = (await import("@/lib/db")).prisma;
  kb = await import("./knowledge.service");
  farmer = await prisma.user.create({
    data: { name: "Farmer", email: "kb-farmer@test.local", passwordHash: "x" },
  });
  admin = await prisma.user.create({
    data: { name: "Admin", email: "kb-admin@test.local", passwordHash: "x", role: "ADMIN" },
  });
}, 240_000);

afterAll(async () => {
  await prisma?.$disconnect().catch(() => undefined);
  const dir = path.join(__dirname, "..", "..", "prisma");
  for (const f of ["test-phase3d.db", "test-phase3d.db-journal"]) {
    const p = path.join(dir, f);
    if (existsSync(p)) rmSync(p, { force: true });
  }
});

describe("fertilizers", () => {
  it("farmers cannot create (403); admin creates UNVERIFIED, invisible to farmers", async () => {
    await expect(
      kb.createFertilizer(farmer.role, farmer.id, { commercialName: "Nope", category: "OTHER", physicalForm: "SOLID", percentageBasis: "MASS_PCT" }),
    ).rejects.toMatchObject({ status: 403 });
    const f = await kb.createFertilizer(admin.role, admin.id, {
      commercialName: "Test Product (fixture)", category: "COMPOUND_NPK", physicalForm: "GRANULAR",
      percentageBasis: "MASS_PCT", nPct: 20, p2o5Pct: 20, k2oPct: 20,
    });
    fertilizerId = f.id;
    expect(f.verificationStatus).toBe("UNVERIFIED");
    expect((await kb.listFertilizersForUser(farmer.role)).length).toBe(0);
    await expect(kb.getFertilizerForUser(farmer.role, fertilizerId)).rejects.toMatchObject({ status: 404 });
    expect((await kb.listFertilizersForUser(admin.role)).length).toBe(1);
  });

  it("rejects composition sum >100% and basis mismatch", async () => {
    await expect(
      kb.createFertilizer(admin.role, admin.id, {
        commercialName: "Bad Sum", category: "OTHER", physicalForm: "SOLID",
        percentageBasis: "MASS_PCT", nPct: 60, p2o5Pct: 60,
      }),
    ).rejects.toMatchObject({ status: 400, code: "COMPOSITION_SUM_EXCEEDS_100" });
    await expect(
      kb.createFertilizer(admin.role, admin.id, {
        commercialName: "Bad Basis", category: "OTHER", physicalForm: "LIQUID",
        percentageBasis: "MASS_VOLUME", nPct: 10, nGPerL: 100,
      }),
    ).rejects.toMatchObject({ status: 400, code: "BASIS_MISMATCH" });
  });

  it("verification requires a source document; then farmers can see it", async () => {
    await expect(
      kb.setFertilizerVerification(admin.role, admin.id, fertilizerId, "VERIFIED"),
    ).rejects.toMatchObject({ status: 400, code: "SOURCE_REQUIRED" });
    await kb.updateFertilizer(admin.role, admin.id, fertilizerId, {
      commercialName: "Test Product (fixture)", category: "COMPOUND_NPK", physicalForm: "GRANULAR",
      percentageBasis: "MASS_PCT", nPct: 20, p2o5Pct: 20, k2oPct: 20,
      sourceDocument: "label photo ref (test fixture)",
    });
    const verified = await kb.setFertilizerVerification(admin.role, admin.id, fertilizerId, "VERIFIED");
    expect(verified.verificationStatus).toBe("VERIFIED");
    expect(verified.verifiedById).toBe(admin.id);
    expect((await kb.listFertilizersForUser(farmer.role)).length).toBe(1);
    await expect(
      kb.updateFertilizer(farmer.role, farmer.id, fertilizerId, {
        commercialName: "Hijack", category: "OTHER", physicalForm: "SOLID", percentageBasis: "UNKNOWN",
      }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("liquid mass/volume product stores g/L concentrations, pcts stay null", async () => {
    const f = await kb.createFertilizer(admin.role, admin.id, {
      commercialName: "Test Liquid (fixture)", category: "COMPOUND_NPK", physicalForm: "LIQUID",
      percentageBasis: "MASS_VOLUME", nGPerL: 90, p2o5GPerL: 60, k2oGPerL: 45,
      sourceDocument: "tech sheet ref (test fixture)",
    });
    expect(f.nPct).toBeNull();
    expect(f.nGPerL).toBe(90);
  });
});

describe("references + rules integrity", () => {
  it("farmers cannot create references; unverified ones are invisible to them", async () => {
    await expect(
      kb.createReference(farmer.role, farmer.id, { citationText: "Nope", sourceType: "INSTITUTION" }),
    ).rejects.toMatchObject({ status: 403 });
    const r = await kb.createReference(admin.role, admin.id, {
      citationText: "Fixture citation (test only — not a real publication)",
      title: "Fixture Title", sourceType: "INSTITUTION",
    });
    referenceId = r.id;
    expect((await kb.listReferencesForUser(farmer.role)).length).toBe(0);
    await expect(kb.getReferenceForUser(farmer.role, referenceId)).rejects.toMatchObject({ status: 404 });
  });

  it("rule schema requires >=1 reference; service rejects unknown references and duplicate codes", async () => {
    expect(() =>
      ruleSchema.parse({
        code: "T1", parameter: "EC_E", operator: "GT", thresholdMin: 1, unit: "dS/m",
        actionType: "FLAG", referenceIds: [],
      }),
    ).toThrow();
    await expect(
      kb.createRule(admin.role, admin.id, {
        code: "TEST_RULE_1", parameter: "EC_E", operator: "GT", thresholdMin: 4, unit: "dS/m",
        actionType: "FLAG", referenceIds: ["does-not-exist"],
      }),
    ).rejects.toMatchObject({ status: 400, code: "INVALID_REFERENCE" });

    const rule = await kb.createRule(admin.role, admin.id, {
      code: "TEST_RULE_1", parameter: "EC_E", operator: "GT", thresholdMin: 4, unit: "dS/m",
      actionType: "FLAG", referenceIds: [referenceId],
    });
    ruleId = rule.id;
    expect(rule.verificationStatus).toBe("UNVERIFIED");
    await expect(
      kb.createRule(admin.role, admin.id, {
        code: "TEST_RULE_1", parameter: "PH", operator: "GT", thresholdMin: 8, unit: "pH",
        actionType: "FLAG", referenceIds: [referenceId],
      }),
    ).rejects.toMatchObject({ status: 409, code: "RULE_CODE_TAKEN" });
  });

  it("unverified reference cannot approve a rule; provisional stays hidden from farmers", async () => {
    await expect(
      kb.setRuleVerification(admin.role, admin.id, ruleId, "VERIFIED_PUBLISHED"),
    ).rejects.toMatchObject({ status: 400, code: "RULE_REFERENCE_UNVERIFIED" });
    const prov = await kb.setRuleVerification(admin.role, admin.id, ruleId, "PROVISIONAL");
    expect(prov.verificationStatus).toBe("PROVISIONAL");
    expect((await kb.listRulesForUser(farmer.role)).length).toBe(0);
    await expect(kb.getRuleForUser(farmer.role, ruleId)).rejects.toMatchObject({ status: 404 });
  });

  it("verified reference approves the rule; farmers then see it; edit revokes approval", async () => {
    await kb.setReferenceVerification(admin.role, admin.id, referenceId, "VERIFIED_PUBLISHED");
    expect((await kb.listReferencesForUser(farmer.role)).length).toBe(1);
    const approved = await kb.setRuleVerification(admin.role, admin.id, ruleId, "VERIFIED_PUBLISHED");
    expect(approved.verificationStatus).toBe("VERIFIED_PUBLISHED");
    expect((await kb.listRulesForUser(farmer.role)).length).toBe(1);

    await kb.setRuleActive(admin.role, admin.id, ruleId, false);
    expect((await kb.listRulesForUser(farmer.role)).length).toBe(0);
    await kb.setRuleActive(admin.role, admin.id, ruleId, true);
    expect((await kb.listRulesForUser(farmer.role)).length).toBe(1);

    await kb.updateRule(admin.role, admin.id, ruleId, {
      code: "TEST_RULE_1", parameter: "EC_E", operator: "GT", thresholdMin: 5, unit: "dS/m",
      actionType: "FLAG", referenceIds: [referenceId],
    });
    expect((await kb.listRulesForUser(farmer.role)).length).toBe(0);
  });

  it("administrative changes are audit-logged", async () => {
    const count = await prisma.auditLog.count({
      where: { userId: admin.id, entityType: { in: ["Fertilizer", "ScientificReference", "RecommendationRule"] } },
    });
    expect(count).toBeGreaterThanOrEqual(5);
  });
});

describe("phase 3d integrity hardening", () => {
  it("editing a verified fertilizer returns it to UNVERIFIED and hides it from farmers", async () => {
    const edited = await kb.updateFertilizer(admin.role, admin.id, fertilizerId, {
      commercialName: "Test Product v2 (fixture)", category: "COMPOUND_NPK", physicalForm: "GRANULAR",
      percentageBasis: "MASS_PCT", nPct: 20, p2o5Pct: 20, k2oPct: 20,
      sourceDocument: "label photo ref (test fixture)",
    });
    expect(edited.verificationStatus).toBe("UNVERIFIED");
    expect(edited.verifiedById).toBeNull();
    expect((await kb.listFertilizersForUser(farmer.role)).length).toBe(0);
    const restored = await kb.setFertilizerVerification(admin.role, admin.id, fertilizerId, "VERIFIED");
    expect(restored.verificationStatus).toBe("VERIFIED");
  });

  it("editing a verified reference resets it; an unverified reference cannot approve a rule", async () => {
    const r2 = await kb.createReference(admin.role, admin.id, {
      citationText: "Second fixture citation (test only)", title: "Fixture Two", sourceType: "INSTITUTION",
    });
    await kb.setReferenceVerification(admin.role, admin.id, r2.id, "VERIFIED_PUBLISHED");
    const edited = await kb.updateReference(admin.role, admin.id, r2.id, {
      citationText: "Second fixture citation (edited, test only)", title: "Fixture Two", sourceType: "INSTITUTION",
    });
    expect(edited.verificationStatus).toBe("UNVERIFIED");
    const rule = await kb.createRule(admin.role, admin.id, {
      code: "TEST_RULE_UNVERIFIED_REF", parameter: "EC_E", operator: "GT", thresholdMin: 4, unit: "dS/m",
      actionType: "FLAG", referenceIds: [r2.id],
    });
    await expect(
      kb.setRuleVerification(admin.role, admin.id, rule.id, "VERIFIED_PUBLISHED"),
    ).rejects.toMatchObject({ status: 400, code: "RULE_REFERENCE_UNVERIFIED" });
  });

  it("rule edits increment ruleVersion and reset approval; unapproved rule cannot be reactivated", async () => {
    const rule = await kb.createRule(admin.role, admin.id, {
      code: "TEST_RULE_VERSION", parameter: "EC_E", operator: "GT", thresholdMin: 4, unit: "dS/m",
      actionType: "FLAG", referenceIds: [referenceId],
    });
    expect(rule.ruleVersion).toBe(1);
    await kb.setRuleVerification(admin.role, admin.id, rule.id, "VERIFIED_PUBLISHED");
    const edited = await kb.updateRule(admin.role, admin.id, rule.id, {
      code: "TEST_RULE_VERSION", parameter: "EC_E", operator: "GT", thresholdMin: 5, unit: "dS/m",
      actionType: "FLAG", referenceIds: [referenceId],
    });
    expect(edited.ruleVersion).toBe(2);
    expect(edited.verificationStatus).toBe("UNVERIFIED");
    await kb.setRuleActive(admin.role, admin.id, rule.id, false);
    await expect(
      kb.setRuleActive(admin.role, admin.id, rule.id, true),
    ).rejects.toMatchObject({ status: 400, code: "RULE_NOT_APPROVED" });
  });

  it("deactivated records stay hidden from farmers but remain readable by admins", async () => {
    await kb.setFertilizerActive(admin.role, admin.id, fertilizerId, false);
    await expect(kb.getFertilizerForUser(farmer.role, fertilizerId)).rejects.toMatchObject({ status: 404 });
    expect((await kb.getFertilizerForUser(admin.role, fertilizerId)).isActive).toBe(false);
    await kb.setFertilizerActive(admin.role, admin.id, fertilizerId, true);

    await kb.setReferenceActive(admin.role, admin.id, referenceId, false);
    await expect(kb.getReferenceForUser(farmer.role, referenceId)).rejects.toMatchObject({ status: 404 });
    expect((await kb.getReferenceForUser(admin.role, referenceId)).isActive).toBe(false);
    await kb.setReferenceActive(admin.role, admin.id, referenceId, true);

    const rule = await kb.createRule(admin.role, admin.id, {
      code: "TEST_RULE_INACTIVE", parameter: "EC_E", operator: "GT", thresholdMin: 4, unit: "dS/m",
      actionType: "FLAG", referenceIds: [referenceId],
    });
    await kb.setRuleVerification(admin.role, admin.id, rule.id, "VERIFIED_PUBLISHED");
    await kb.setRuleActive(admin.role, admin.id, rule.id, false);
    await expect(kb.getRuleForUser(farmer.role, rule.id)).rejects.toMatchObject({ status: 404 });
    expect((await kb.getRuleForUser(admin.role, rule.id)).isActive).toBe(false);
  });
});
