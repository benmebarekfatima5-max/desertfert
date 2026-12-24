import { execSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const TEST_DB = "file:./test-phase3c.db";
process.env.DATABASE_URL = TEST_DB;

let prisma: (typeof import("@/lib/db"))["prisma"];
let lab: typeof import("./lab.service");
let farmSvc: typeof import("./farm.service");
let userA: { id: string };
let userB: { id: string };
let plotId = "";
let soil1Id = "";
let water1Id = "";

beforeAll(async () => {
  const dbPath = path.join(__dirname, "..", "..", "prisma", "test-phase3c.db");
  if (existsSync(dbPath)) rmSync(dbPath, { force: true });
  execSync("npm.cmd run db:push -- --skip-generate", {
    cwd: path.join(__dirname, "..", ".."),
    env: { ...process.env, DATABASE_URL: TEST_DB },
    stdio: "pipe",
    timeout: 180_000,
  });
  prisma = (await import("@/lib/db")).prisma;
  lab = await import("./lab.service");
  farmSvc = await import("./farm.service");
  const mk = (email: string) =>
    prisma.user.create({ data: { name: email, email, passwordHash: "test-hash" } });
  userA = await mk("lab-a@test.local");
  userB = await mk("lab-b@test.local");
  const farm = await farmSvc.createFarm(userA.id, { name: "Lab Farm" });
  const plot = await farmSvc.createPlot(userA.id, farm.id, { name: "Lab Plot", irrigationMethod: "DRIP", productionStatus: "UNKNOWN" });
  plotId = plot.id;
}, 240_000);

afterAll(async () => {
  await prisma?.$disconnect().catch(() => undefined);
  const dir = path.join(__dirname, "..", "..");
  for (const rel of ["prisma/test-phase3c.db", "prisma/test-phase3c.db-journal"]) {
    const p = path.join(dir, rel);
    if (existsSync(p)) rmSync(p, { force: true });
  }
  const uploads = path.join(dir, "uploads", userA.id);
  if (existsSync(uploads)) rmSync(uploads, { recursive: true, force: true });
});

describe("soil analyses", () => {
  it("creates with EC distinct from ECe, methods and missing preserved as null", async () => {
    const rec = await lab.createSoilAnalysis(userA.id, plotId, {
      sampledAt: "2026-01-01", labName: "Test Lab",
      ecValue: 8, ecStatus: "MEASURED", ecUnit: "dS/m", ecMethod: "RATIO_1_5", extractionRatio: "1:5",
      ecE: 2, ecEStatus: "MEASURED", ecEUnit: "dS/m", ecESource: "MEASURED",
      ph: 7.8, phStatus: "MEASURED",
      availableP: 12, availablePStatus: "MEASURED", availablePUnit: "mg/kg", phosphorusMethod: "Olsen (test fixture)",
    });
    soil1Id = rec.id;
    expect(rec.ecValue).toBe(8);
    expect(rec.ecE).toBe(2);
    expect(rec.ecMethod).toBe("RATIO_1_5");
    expect(rec.extractionRatio).toBe("1:5");
    expect(rec.availableN).toBeNull();
    expect(rec.availableNStatus).toBe("MISSING");
    expect(rec.phosphorusMethod).toBe("Olsen (test fixture)");
  });

  it("rejects status/value mismatch and undocumented derived ECe", async () => {
    await expect(
      lab.createSoilAnalysis(userA.id, plotId, {
        sampledAt: "2026-01-02", ph: 7.5, phStatus: "MISSING",
      }),
    ).rejects.toMatchObject({ status: 400, code: "STATUS_VALUE_MISMATCH" });
    await expect(
      lab.createSoilAnalysis(userA.id, plotId, {
        sampledAt: "2026-01-02", ecE: 3, ecEStatus: "ESTIMATED", ecESource: "DERIVED_FROM_EC",
      }),
    ).rejects.toMatchObject({ status: 400, code: "ECE_DERIVATION_NOTE_REQUIRED" });
    const derived = await lab.createSoilAnalysis(userA.id, plotId, {
      sampledAt: "2026-01-03", ecE: 3, ecEStatus: "ESTIMATED", ecESource: "DERIVED_FROM_EC",
      ecEDerivationNote: "lab conversion factor stated in report (test fixture)",
    });
    expect(derived.ecESource).toBe("DERIVED_FROM_EC");
  });

  it("correction creates a new row; old row preserved", async () => {
    const corrected = await lab.correctSoilAnalysis(userA.id, soil1Id, {
      sampledAt: "2026-01-01", labName: "Test Lab",
      ecE: 2.5, ecEStatus: "MEASURED", ecEUnit: "dS/m", ecESource: "MEASURED",
      ph: 7.9, phStatus: "MEASURED",
    });
    expect(corrected.supersedesId).toBe(soil1Id);
    const old = await lab.getSoilAnalysis(userA.id, soil1Id);
    expect(old.ecE).toBe(2);
    expect(old.supersededBy).toHaveLength(1);
    const list = await lab.listSoilAnalyses(userA.id, plotId);
    expect(list.length).toBeGreaterThanOrEqual(3);
  });

  it("cross-user soil access is 404", async () => {
    await expect(lab.listSoilAnalyses(userB.id, plotId)).rejects.toMatchObject({ status: 404 });
    await expect(lab.getSoilAnalysis(userB.id, soil1Id)).rejects.toMatchObject({ status: 404 });
    await expect(
      lab.createSoilAnalysis(userB.id, plotId, { sampledAt: "2026-01-01" }),
    ).rejects.toMatchObject({ status: 404 });
  });
});

describe("water analyses + SAR", () => {
  it("computes SAR from mg/L ions with documented conversion", async () => {
    const rec = await lab.createWaterAnalysis(userA.id, plotId, {
      sampledAt: "2026-02-01", ecW: 1.8, ecWStatus: "MEASURED", ph: 7.6, phStatus: "MEASURED",
      sodium: 230, sodiumStatus: "MEASURED", sodiumUnit: "mg/L",
      calcium: 80.16, calciumStatus: "MEASURED", calciumUnit: "mg/L",
      magnesium: 48.6, magnesiumStatus: "MEASURED", magnesiumUnit: "mg/L",
      chloride: 200, chlorideStatus: "MEASURED", chlorideUnit: "mg/L",
      sulfate: 300, sulfateStatus: "MEASURED", sulfateUnit: "mg/L",
    });
    water1Id = rec.id;
    const expected = 230 / 22.99 / Math.sqrt((80.16 / 20.04 + 48.6 / 12.15) / 2);
    expect(rec.sar).not.toBeNull();
    expect(Math.abs((rec.sar as number) - expected)).toBeLessThan(1e-9);
    expect(rec.sarSource).toBe("COMPUTED");
    expect(rec.sarFormulaVersion).toBe("SARv1");
    expect(JSON.parse(rec.sarInputsJson as string).mode).toBe("COMPUTED");
  });

  it("never computes SAR with incompatible units or missing ions", async () => {
    const incompatible = await lab.createWaterAnalysis(userA.id, plotId, {
      sampledAt: "2026-02-02",
      sodium: 10, sodiumStatus: "MEASURED", sodiumUnit: "mmol/L",
      calcium: 4, calciumStatus: "MEASURED", calciumUnit: "mmol/L",
      magnesium: 2, magnesiumStatus: "MEASURED", magnesiumUnit: "mmol/L",
    });
    expect(incompatible.sar).toBeNull();
    expect(incompatible.sarStatus).toBe("MISSING");
    expect(JSON.parse(incompatible.sarInputsJson as string).reason).toBe("INCOMPATIBLE_UNITS");

    const missing = await lab.createWaterAnalysis(userA.id, plotId, {
      sampledAt: "2026-02-03",
      sodium: 10, sodiumStatus: "MEASURED", sodiumUnit: "meq/L",
      calcium: 4, calciumStatus: "MEASURED", calciumUnit: "meq/L",
      // magnesium missing
    });
    expect(missing.sar).toBeNull();
    expect(JSON.parse(missing.sarInputsJson as string).reason).toBe("MISSING_ION");
  });

  it("stores lab-reported SAR distinctly from computed", async () => {
    const rec = await lab.createWaterAnalysis(userA.id, plotId, {
      sampledAt: "2026-02-04",
      sar: 7.25, sarStatus: "MEASURED", sarSource: "LAB",
      sodium: 10, sodiumStatus: "MEASURED", sodiumUnit: "meq/L",
      calcium: 4, calciumStatus: "MEASURED", calciumUnit: "meq/L",
      magnesium: 2, magnesiumStatus: "MEASURED", magnesiumUnit: "meq/L",
    });
    expect(rec.sar).toBe(7.25);
    expect(rec.sarSource).toBe("LAB");
    expect(rec.sarFormulaVersion).toBeNull();
  });

  it("cross-user water access is 404", async () => {
    await expect(lab.getWaterAnalysis(userB.id, water1Id)).rejects.toMatchObject({ status: 404 });
  });
});

describe("comparison rules", () => {
  it("soil: ECe comparable, different EC ratio and P unit flagged", async () => {
    const s2 = await lab.createSoilAnalysis(userA.id, plotId, {
      sampledAt: "2026-06-01",
      ecValue: 9, ecStatus: "MEASURED", ecUnit: "dS/m", ecMethod: "RATIO_1_2", extractionRatio: "1:2",
      ecE: 3, ecEStatus: "MEASURED", ecEUnit: "dS/m", ecESource: "MEASURED",
      availableP: 15, availablePStatus: "MEASURED", availablePUnit: "ppm", phosphorusMethod: "Olsen (test fixture)",
    });
    // Compare the original Jan row (preserved values incl. EC 1:5 + P) vs June.
    const { analyses, rows } = await lab.compareSoilAnalyses(userA.id, plotId, soil1Id, s2.id);
    expect(analyses).toHaveLength(2);
    const byKey = Object.fromEntries(rows.map((r) => [r.key, r]));
    expect(byKey.ecE.comparable).toBe(true);
    expect(byKey.ecE.delta).toBeCloseTo(1, 9);
    expect(byKey.ec.comparable).toBe(false);
    expect(byKey.ec.reason).toBe("DIFFERENT_METHOD");
    expect(byKey.availableP.comparable).toBe(false);
    expect(byKey.availableP.reason).toBe("INCOMPATIBLE_UNITS");
  });

  it("water: SAR from different sources is flagged non-comparable", async () => {
    const labSar = (await lab.listWaterAnalyses(userA.id, plotId)).find(
      (x) => x.sarSource === "LAB",
    );
    expect(labSar).toBeTruthy();
    const { rows } = await lab.compareWaterAnalyses(userA.id, plotId, water1Id, labSar!.id);
    const sarRow = rows.find((r) => r.key === "sar");
    expect(sarRow?.comparable).toBe(false);
    expect(sarRow?.reason).toBe("DIFFERENT_METHOD");
  });
});

describe("attachments security", () => {
  const fakePdf = Buffer.from("%PDF-1.4\n% test fixture\n");
  it("stores a valid report privately and serves only the owner", async () => {
    const att = await lab.attachLabFile(userA.id, "soil", soil1Id, {
      name: "lab-report.pdf", buffer: fakePdf,
    });
    const abs = path.join(process.cwd(), "uploads", att.storagePath);
    expect(existsSync(abs)).toBe(true);
    const read = await lab.readAttachment(userA.id, att.id);
    expect(read.buffer.subarray(0, 5).toString()).toBe("%PDF-");
    expect(read.attachment.mimeType).toBe("application/pdf");
    await expect(lab.readAttachment(userB.id, att.id)).rejects.toMatchObject({ status: 404 });
    await expect(lab.deleteAttachment(userB.id, att.id)).rejects.toMatchObject({ status: 404 });
    await lab.deleteAttachment(userA.id, att.id);
    expect(existsSync(abs)).toBe(false);
  });

  it("rejects spoofed content, wrong extension and oversize files", async () => {
    await expect(
      lab.attachLabFile(userA.id, "soil", soil1Id, { name: "fake.pdf", buffer: Buffer.from("not a pdf") }),
    ).rejects.toMatchObject({ status: 400, code: "FILE_TYPE_INVALID" });
    await expect(
      lab.attachLabFile(userA.id, "soil", soil1Id, { name: "report.png", buffer: fakePdf }),
    ).rejects.toMatchObject({ status: 400, code: "FILE_TYPE_INVALID" });
    const big = Buffer.alloc(lab.MAX_ATTACHMENT_BYTES + 1);
    fakePdf.copy(big, 0);
    await expect(
      lab.attachLabFile(userA.id, "soil", soil1Id, { name: "big.pdf", buffer: big }),
    ).rejects.toMatchObject({ status: 413, code: "FILE_TOO_LARGE" });
  });
});

describe("phase 3c audit fixes", () => {
  it("rejects implausible future sampling dates", async () => {
    await expect(
      lab.createSoilAnalysis(userA.id, plotId, { sampledAt: "2099-01-01" }),
    ).rejects.toMatchObject({ status: 400, code: "INVALID_DATE" });
  });

  it("rejects correcting an already-superseded analysis (no branching chains)", async () => {
    await expect(
      lab.correctSoilAnalysis(userA.id, soil1Id, { sampledAt: "2026-01-01", ph: 7.1, phStatus: "MEASURED" }),
    ).rejects.toMatchObject({ status: 409, code: "ALREADY_SUPERSEDED" });
  });

  it("stores phMethod + ecWUnit; pH comparison flags different methods", async () => {
    const wA = await lab.createWaterAnalysis(userA.id, plotId, {
      sampledAt: "2026-03-01", ecW: 2, ecWStatus: "MEASURED", ecWUnit: "mS/cm",
      ph: 7.0, phStatus: "MEASURED", phMethod: "fixture method A",
    });
    expect(wA.ecWUnit).toBe("mS/cm");
    expect(wA.phMethod).toBe("fixture method A");
    const wB = await lab.createWaterAnalysis(userA.id, plotId, {
      sampledAt: "2026-03-02", ecW: 2.5, ecWStatus: "MEASURED", ecWUnit: "dS/m",
      ph: 7.4, phStatus: "MEASURED", phMethod: "fixture method B",
    });
    const { rows } = await lab.compareWaterAnalyses(userA.id, plotId, wA.id, wB.id);
    const byKey = Object.fromEntries(rows.map((r) => [r.key, r]));
    expect(byKey.ph.comparable).toBe(false);
    expect(byKey.ph.reason).toBe("DIFFERENT_METHOD");
    expect(byKey.ecW.comparable).toBe(true);
    expect(byKey.ecW.delta).toBeCloseTo(0.5, 9);
  });
});
