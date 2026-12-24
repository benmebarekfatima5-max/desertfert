import { execSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { farmSchema, palmGroupSchema, plotSchema } from "@/lib/validation";

// Isolated test DB: env must be set BEFORE the prisma singleton is imported
// (all service imports below are dynamic for that reason).
const TEST_DB = "file:./test-phase3b.db";
process.env.DATABASE_URL = TEST_DB;

let prisma: (typeof import("@/lib/db"))["prisma"];
let svc: typeof import("./farm.service");
let authSvc: typeof import("./auth.service");
let userA: { id: string };
let userB: { id: string };
let admin: { id: string; role: string };
let farmId = "";
let plotId = "";
let groupId = "";
let palmId = "";
let cultivarId = "";
let unknownGroupId = "";

beforeAll(async () => {
  const dbPath = path.join(__dirname, "..", "..", "prisma", "test-phase3b.db");
  if (existsSync(dbPath)) rmSync(dbPath, { force: true });
  execSync("npm.cmd run db:push -- --skip-generate", {
    cwd: path.join(__dirname, "..", ".."),
    env: { ...process.env, DATABASE_URL: TEST_DB },
    stdio: "pipe",
    timeout: 180_000,
  });
  prisma = (await import("@/lib/db")).prisma;
  svc = await import("./farm.service");
  authSvc = await import("./auth.service");
  const mk = (email: string, role = "FARMER") =>
    prisma.user.create({ data: { name: email, email, passwordHash: "test-hash", role } });
  userA = await mk("a@test.local");
  userB = await mk("b@test.local");
  admin = await mk("admin@test.local", "ADMIN");
}, 240_000);

afterAll(async () => {
  await prisma?.$disconnect().catch(() => undefined);
  const dir = path.join(__dirname, "..", "..", "prisma");
  for (const f of ["test-phase3b.db", "test-phase3b.db-journal"]) {
    const p = path.join(dir, f);
    if (existsSync(p)) rmSync(p, { force: true });
  }
});

describe("farms: CRUD + ownership isolation", () => {
  it("creates and edits a farm for its owner", async () => {
    const farm = await svc.createFarm(userA.id, {
      name: "Test Farm", wilaya: "Ouargla", geoLat: 31.95, geoLong: 5.33, sizeHa: 10,
    });
    farmId = farm.id;
    expect(farm.name).toBe("Test Farm");
    const updated = await svc.updateFarm(userA.id, farmId, {
      name: "Test Farm", wilaya: "Biskra", commune: "Tolga",
    });
    expect(updated.wilaya).toBe("Biskra");
    expect(updated.commune).toBe("Tolga");
  });

  it("cross-user farm access/update/delete all look like 404", async () => {
    await expect(svc.getOwnedFarm(userB.id, farmId)).rejects.toMatchObject({ status: 404 });
    await expect(
      svc.updateFarm(userB.id, farmId, { name: "Hijacked" }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(svc.deleteFarm(userB.id, farmId)).rejects.toMatchObject({ status: 404 });
  });

  it("rejects invalid farm input (lat out of range, negative area)", () => {
    expect(() => farmSchema.parse({ name: "X", geoLat: 999 })).toThrow();
    expect(() => farmSchema.parse({ name: "X", sizeHa: -1 })).toThrow();
  });
});

describe("plots + parent-farm validation", () => {
  it("creates a plot under an owned farm", async () => {
    const plot = await svc.createPlot(userA.id, farmId, {
      name: "Plot 1", areaHa: 5, palmCount: 120, irrigationMethod: "DRIP", productionStatus: "UNKNOWN",
    });
    plotId = plot.id;
    expect(plot.farmId).toBe(farmId);
    expect(plot.palmCount).toBe(120);
  });

  it("records and updates the recorded palm count", async () => {
    const updated = await svc.updatePlot(userA.id, plotId, {
      name: "Plot 1", areaHa: 5, palmCount: 100, irrigationMethod: "DRIP", productionStatus: "UNKNOWN",
    });
    expect(updated.palmCount).toBe(100);
  });

  it("accepts a missing palm count and rejects invalid palm counts", async () => {
    const plot = await svc.createPlot(userA.id, farmId, {
      name: "Plot no count", irrigationMethod: "DRIP", productionStatus: "UNKNOWN",
    });
    expect(plot.palmCount).toBeNull();
    await svc.deletePlot(userA.id, plot.id);
    expect(() => plotSchema.parse({ name: "P", palmCount: -1 })).toThrow();
    expect(() => plotSchema.parse({ name: "P", palmCount: 1.5 })).toThrow();
    expect(() => plotSchema.parse({ name: "P", palmCount: 0 })).not.toThrow();
  });

  it("rejects plot creation under another user's farm", async () => {
    await expect(
      svc.createPlot(userB.id, farmId, { name: "Nope", irrigationMethod: "DRIP", productionStatus: "UNKNOWN" }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("rejects unknown cultivar and invalid plot input", async () => {
    await expect(
      svc.createPlot(userA.id, farmId, { name: "P2", cultivarId: "does-not-exist", irrigationMethod: "DRIP", productionStatus: "UNKNOWN" }),
    ).rejects.toMatchObject({ status: 400, code: "INVALID_CULTIVAR" });
    expect(() => plotSchema.parse({ name: "P", areaHa: -3 })).toThrow();
    expect(() => palmGroupSchema.parse({ label: "G", count: 0 })).toThrow();
  });
});

describe("cultivars: registry rules", () => {
  it("farmers cannot create cultivars (403), admin can", async () => {
    await expect(
      svc.createCultivar("FARMER", userA.id, { nameEn: "Test" }),
    ).rejects.toMatchObject({ status: 403 });
    const c = await svc.createCultivar(admin.role, admin.id, {
      nameEn: "Test Cultivar", nameAr: "صنف اختبار", sourceNote: "test fixture",
    });
    cultivarId = c.id;
    expect(c.verificationStatus).toBe("UNVERIFIED");
    expect(c.scientificName).toBe("Phoenix dactylifera L.");
    const verified = await svc.setCultivarVerification(admin.role, admin.id, cultivarId, "VERIFIED");
    expect(verified.verificationStatus).toBe("VERIFIED");
  });
});

describe("palms + groups", () => {
  it("registers a palm group (count 25) and one with unknown count", async () => {
    const g = await svc.createPalmGroup(userA.id, plotId, {
      label: "Group A", cultivarId, count: 25, ageYears: 12, ageStatus: "ESTIMATED",
      plantingDate: "2012-01-15",
    });
    groupId = g.id;
    expect(g.count).toBe(25);
    expect(g.ageStatus).toBe("ESTIMATED");
    expect(g.plantingDate?.toISOString().slice(0, 10)).toBe("2012-01-15");
    const unknown = await svc.createPalmGroup(userA.id, plotId, { label: "Group ?" });
    unknownGroupId = unknown.id;
    expect(unknown.count).toBeNull();
    expect(unknown.ageStatus).toBe("MISSING");
  });

  it("registers an individual palm in the group, age status forced MISSING when age unknown", async () => {
    const p = await svc.createPalm(userA.id, plotId, {
      label: "Palm A1", cultivarId, groupId, healthStatus: "APPARENTLY_HEALTHY", productionStatus: "UNKNOWN",
    });
    palmId = p.id;
    expect(p.ageStatus).toBe("MISSING");
    expect(p.cultivarId).toBe(cultivarId);
  });

  it("rejects palm on another user's plot and group from another plot", async () => {
    await expect(
      svc.createPalm(userB.id, plotId, { label: "Nope", healthStatus: "UNKNOWN", productionStatus: "UNKNOWN" }),
    ).rejects.toMatchObject({ status: 404 });
    const otherPlot = await svc.createPlot(userA.id, farmId, { name: "Other", irrigationMethod: "BASIN", productionStatus: "UNKNOWN" });
    await expect(
      svc.createPalm(userA.id, otherPlot.id, { label: "X", groupId, healthStatus: "UNKNOWN", productionStatus: "UNKNOWN" }),
    ).rejects.toMatchObject({ status: 400, code: "INVALID_GROUP" });
    await svc.deletePlot(userA.id, otherPlot.id);
  });
});

describe("dashboard stats (real counts)", () => {
  it("counts farms/plots/palms for the owner only", async () => {
    const s = await svc.getDashboardStats(userA.id);
    expect(s.farms).toBe(1);
    expect(s.plots).toBe(1);
    expect(s.individualPalms).toBe(1);
    expect(s.groupPalms).toBe(25);
    expect(s.groupsWithUnknownCount).toBe(1);
    const sb = await svc.getDashboardStats(userB.id);
    expect(sb.farms).toBe(0);
    expect(sb.individualPalms).toBe(0);
  });
});

describe("safe deletion", () => {
  it("farm with plots, plot with palms, group with members all refuse (409)", async () => {
    await expect(svc.deleteFarm(userA.id, farmId)).rejects.toMatchObject({ status: 409, code: "FARM_HAS_PLOTS" });
    await expect(svc.deletePlot(userA.id, plotId)).rejects.toMatchObject({ status: 409, code: "PLOT_HAS_PALMS" });
    await expect(svc.deletePalmGroup(userA.id, groupId)).rejects.toMatchObject({ status: 409, code: "GROUP_HAS_PALMS" });
  });

  it("deleting in dependency order succeeds", async () => {
    await svc.deletePalm(userA.id, palmId);
    await expect(svc.deletePalm(userB.id, palmId)).rejects.toMatchObject({ status: 404 });
    await svc.deletePalmGroup(userA.id, groupId);
    await svc.deletePalmGroup(userA.id, unknownGroupId);
    await svc.deletePlot(userA.id, plotId);
    await svc.deleteFarm(userA.id, farmId);
    const s = await svc.getDashboardStats(userA.id);
    expect(s.farms).toBe(0);
  });
});

describe("auth regression", () => {
  it("register + login works, wrong password rejected", async () => {
    const u = await authSvc.registerUser({
      name: "Auth Test", email: "auth-3b@test.local", password: "auth-pass-123", preferredLocale: "ar",
    });
    const logged = await authSvc.loginUser({ email: "auth-3b@test.local", password: "auth-pass-123" });
    expect(logged.id).toBe(u.id);
    await expect(
      authSvc.loginUser({ email: "auth-3b@test.local", password: "wrong" }),
    ).rejects.toMatchObject({ status: 401 });
    await prisma.user.delete({ where: { id: u.id } });
  });
});
