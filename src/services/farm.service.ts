import { prisma } from "@/lib/db";
import type {
  CultivarInput,
  FarmInput,
  PalmGroupInput,
  PalmInput,
  PlotInput,
} from "@/lib/validation";

// ---- errors (mapped to HTTP in routes; messages never leak DB internals) ----
export class ServiceError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly messageKey: string,
  ) {
    super(messageKey);
    this.name = "ServiceError";
  }
}
export const notFound = () => new ServiceError(404, "NOT_FOUND", "errors.notFound");
export const conflict = (code: string, key: string) => new ServiceError(409, code, key);
export const badRequest = (code: string, key: string) => new ServiceError(400, code, key);
export const forbidden = () => new ServiceError(403, "FORBIDDEN", "errors.forbidden");

// ---- helpers ----
function toDateOrNull(iso: string | undefined): Date | null {
  if (!iso) return null;
  const d = new Date(`${iso}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}
function ageStatusFor(value: number | null | undefined, status?: string) {
  if (value === null || value === undefined) return "MISSING";
  return status ?? "ESTIMATED";
}
async function audit(
  userId: string,
  action: string,
  entityType: string,
  entityId: string,
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0] = prisma,
) {
  await (tx as typeof prisma).auditLog.create({
    data: { userId, action, entityType, entityId },
  });
}

export async function ensureDatePalmCropModule() {
  return prisma.cropModule.upsert({
    where: { code: "date-palm" },
    update: {},
    create: { code: "date-palm", nameEn: "Date Palm", nameAr: "نخيل التمر", isActive: true },
  });
}

async function assertCultivarExists(cultivarId?: string | null) {
  if (!cultivarId) return;
  const found = await prisma.cultivar.findUnique({ where: { id: cultivarId } });
  if (!found) throw badRequest("INVALID_CULTIVAR", "cultivar.invalid");
}

// ---- ownership guards (cross-user access always looks like 404) ----
export async function getOwnedFarm(userId: string, farmId: string) {
  const farm = await prisma.farm.findFirst({
    where: { id: farmId, ownerId: userId, isActive: true },
  });
  if (!farm) throw notFound();
  return farm;
}
export async function getOwnedPlot(userId: string, plotId: string) {
  const plot = await prisma.plot.findFirst({
    where: { id: plotId, isActive: true, farm: { ownerId: userId, isActive: true } },
    include: { farm: true, cultivar: true },
  });
  if (!plot) throw notFound();
  return plot;
}

// ---- farms ----
export async function listFarms(userId: string) {
  return prisma.farm.findMany({
    where: { ownerId: userId, isActive: true },
    include: { _count: { select: { plots: true } } },
    orderBy: { createdAt: "desc" },
  });
}
export async function createFarm(userId: string, input: FarmInput) {
  return prisma.$transaction(async (tx) => {
    const farm = await tx.farm.create({
      data: {
        ownerId: userId,
        name: input.name,
        description: input.description || null,
        location: input.location || null,
        wilaya: input.wilaya || null,
        commune: input.commune || null,
        geoLat: input.geoLat ?? null,
        geoLong: input.geoLong ?? null,
        sizeHa: input.sizeHa ?? null,
        notes: input.notes || null,
      },
    });
    await audit(userId, "FARM_CREATE", "Farm", farm.id, tx);
    return farm;
  });
}
export async function updateFarm(userId: string, farmId: string, input: FarmInput) {
  await getOwnedFarm(userId, farmId);
  return prisma.$transaction(async (tx) => {
    const farm = await tx.farm.update({
      where: { id: farmId },
      data: {
        name: input.name,
        description: input.description || null,
        location: input.location || null,
        wilaya: input.wilaya || null,
        commune: input.commune || null,
        geoLat: input.geoLat ?? null,
        geoLong: input.geoLong ?? null,
        sizeHa: input.sizeHa ?? null,
        notes: input.notes || null,
      },
    });
    await audit(userId, "FARM_UPDATE", "Farm", farm.id, tx);
    return farm;
  });
}
export async function deleteFarm(userId: string, farmId: string) {
  await getOwnedFarm(userId, farmId);
  const plotCount = await prisma.plot.count({ where: { farmId, isActive: true } });
  if (plotCount > 0) throw conflict("FARM_HAS_PLOTS", "farms.hasPlots");
  return prisma.$transaction(async (tx) => {
    await tx.farm.delete({ where: { id: farmId } });
    await audit(userId, "FARM_DELETE", "Farm", farmId, tx);
  });
}

// ---- plots ----
export async function listPlots(userId: string, farmId: string) {
  await getOwnedFarm(userId, farmId);
  return prisma.plot.findMany({
    where: { farmId, isActive: true },
    include: {
      cultivar: true,
      _count: { select: { palms: true, palmGroups: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}
export async function createPlot(userId: string, farmId: string, input: PlotInput) {
  await getOwnedFarm(userId, farmId);
  await assertCultivarExists(input.cultivarId);
  const crop = await ensureDatePalmCropModule();
  return prisma.$transaction(async (tx) => {
    const plot = await tx.plot.create({
      data: {
        farmId,
        cropModuleId: crop.id,
        cultivarId: input.cultivarId || null,
        name: input.name,
        areaHa: input.areaHa ?? null,
        palmCount: input.palmCount ?? null,
        soilTextureClass: input.soilTextureClass || null,
        irrigationMethod: input.irrigationMethod,
        irrigationFrequencyPerWeek: input.irrigationFrequencyPerWeek ?? null,
        plantingDensityPerHa: input.plantingDensityPerHa ?? null,
        plantingDensityStatus: ageStatusFor(input.plantingDensityPerHa, input.plantingDensityStatus),
        productionStatus: input.productionStatus,
        location: input.location || null,
        notes: input.notes || null,
      },
    });
    await audit(userId, "PLOT_CREATE", "Plot", plot.id, tx);
    return plot;
  });
}
export async function updatePlot(userId: string, plotId: string, input: PlotInput) {
  await getOwnedPlot(userId, plotId);
  await assertCultivarExists(input.cultivarId);
  return prisma.$transaction(async (tx) => {
    const plot = await tx.plot.update({
      where: { id: plotId },
      data: {
        cultivarId: input.cultivarId || null,
        name: input.name,
        areaHa: input.areaHa ?? null,
        palmCount: input.palmCount ?? null,
        soilTextureClass: input.soilTextureClass || null,
        irrigationMethod: input.irrigationMethod,
        irrigationFrequencyPerWeek: input.irrigationFrequencyPerWeek ?? null,
        plantingDensityPerHa: input.plantingDensityPerHa ?? null,
        plantingDensityStatus: ageStatusFor(input.plantingDensityPerHa, input.plantingDensityStatus),
        productionStatus: input.productionStatus,
        location: input.location || null,
        notes: input.notes || null,
      },
    });
    await audit(userId, "PLOT_UPDATE", "Plot", plot.id, tx);
    return plot;
  });
}
export async function deletePlot(userId: string, plotId: string) {
  await getOwnedPlot(userId, plotId);
  const [palms, groups, soils, waters, plans] = await Promise.all([
    prisma.datePalm.count({ where: { plotId } }),
    prisma.palmGroup.count({ where: { plotId } }),
    prisma.soilAnalysis.count({ where: { plotId } }),
    prisma.waterAnalysis.count({ where: { plotId } }),
    prisma.fertilizationPlan.count({ where: { plotId } }),
  ]);
  if (palms > 0 || groups > 0) throw conflict("PLOT_HAS_PALMS", "plots.hasPalms");
  if (soils + waters + plans > 0) throw conflict("PLOT_HAS_RECORDS", "plots.hasRecords");
  return prisma.$transaction(async (tx) => {
    await tx.plot.delete({ where: { id: plotId } });
    await audit(userId, "PLOT_DELETE", "Plot", plotId, tx);
  });
}

// ---- cultivars (registry: everyone reads, ADMIN writes/verifies) ----
export async function listCultivars() {
  await ensureDatePalmCropModule();
  return prisma.cultivar.findMany({ orderBy: [{ nameEn: "asc" }, { nameAr: "asc" }] });
}
export async function getCultivar(id: string) {
  const c = await prisma.cultivar.findUnique({ where: { id } });
  if (!c) throw notFound();
  return c;
}
function assertAdmin(role: string) {
  if (role !== "ADMIN") throw forbidden();
}
export async function createCultivar(role: string, userId: string, input: CultivarInput) {
  assertAdmin(role);
  const crop = await ensureDatePalmCropModule();
  return prisma.$transaction(async (tx) => {
    const cultivar = await tx.cultivar.create({
      data: {
        cropModuleId: crop.id,
        scientificName: input.scientificName || "Phoenix dactylifera L.",
        nameAr: input.nameAr || null,
        nameEn: input.nameEn || null,
        localNames: input.localNames || null,
        description: input.description || null,
        origin: input.origin || null,
        sourceNote: input.sourceNote || null,
        notes: input.notes || null,
      },
    });
    await audit(userId, "CULTIVAR_CREATE", "Cultivar", cultivar.id, tx);
    return cultivar;
  });
}
export async function updateCultivar(role: string, userId: string, id: string, input: CultivarInput) {
  assertAdmin(role);
  await getCultivar(id);
  return prisma.$transaction(async (tx) => {
    const cultivar = await tx.cultivar.update({
      where: { id },
      data: {
        scientificName: input.scientificName || "Phoenix dactylifera L.",
        nameAr: input.nameAr || null,
        nameEn: input.nameEn || null,
        localNames: input.localNames || null,
        description: input.description || null,
        origin: input.origin || null,
        sourceNote: input.sourceNote || null,
        notes: input.notes || null,
      },
    });
    await audit(userId, "CULTIVAR_UPDATE", "Cultivar", cultivar.id, tx);
    return cultivar;
  });
}
export async function setCultivarVerification(
  role: string,
  userId: string,
  id: string,
  status: "VERIFIED" | "REJECTED" | "UNVERIFIED",
) {
  assertAdmin(role);
  await getCultivar(id);
  return prisma.$transaction(async (tx) => {
    const cultivar = await tx.cultivar.update({
      where: { id },
      data: {
        verificationStatus: status,
        verifiedById: status === "VERIFIED" ? userId : null,
        verifiedAt: status === "VERIFIED" ? new Date() : null,
      },
    });
    await audit(userId, "CULTIVAR_VERIFY", "Cultivar", cultivar.id, tx);
    return cultivar;
  });
}

// ---- individual palms ----
export async function listPalms(userId: string, plotId: string) {
  await getOwnedPlot(userId, plotId);
  return prisma.datePalm.findMany({
    where: { plotId },
    include: { cultivar: true, group: true },
    orderBy: { createdAt: "desc" },
  });
}
async function assertGroupOnPlot(groupId: string | null | undefined, plotId: string) {
  if (!groupId) return;
  const g = await prisma.palmGroup.findFirst({ where: { id: groupId, plotId } });
  if (!g) throw badRequest("INVALID_GROUP", "palms.invalidGroup");
}
export async function createPalm(userId: string, plotId: string, input: PalmInput) {
  await getOwnedPlot(userId, plotId);
  await assertCultivarExists(input.cultivarId);
  await assertGroupOnPlot(input.groupId, plotId);
  return prisma.$transaction(async (tx) => {
    const palm = await tx.datePalm.create({
      data: {
        plotId,
        groupId: input.groupId || null,
        cultivarId: input.cultivarId || null,
        label: input.label,
        ageYears: input.ageYears ?? null,
        ageStatus: ageStatusFor(input.ageYears, input.ageStatus),
        plantingDate: toDateOrNull(input.plantingDate),
        healthStatus: input.healthStatus,
        productionStatus: input.productionStatus,
        healthNotes: input.healthNotes || null,
      },
    });
    await audit(userId, "PALM_CREATE", "DatePalm", palm.id, tx);
    return palm;
  });
}
export async function updatePalm(userId: string, palmId: string, input: PalmInput) {
  const existing = await prisma.datePalm.findUnique({ where: { id: palmId } });
  if (!existing) throw notFound();
  await getOwnedPlot(userId, existing.plotId);
  await assertCultivarExists(input.cultivarId);
  await assertGroupOnPlot(input.groupId, existing.plotId);
  return prisma.$transaction(async (tx) => {
    const palm = await tx.datePalm.update({
      where: { id: palmId },
      data: {
        groupId: input.groupId || null,
        cultivarId: input.cultivarId || null,
        label: input.label,
        ageYears: input.ageYears ?? null,
        ageStatus: ageStatusFor(input.ageYears, input.ageStatus),
        plantingDate: toDateOrNull(input.plantingDate),
        healthStatus: input.healthStatus,
        productionStatus: input.productionStatus,
        healthNotes: input.healthNotes || null,
      },
    });
    await audit(userId, "PALM_UPDATE", "DatePalm", palm.id, tx);
    return palm;
  });
}
export async function deletePalm(userId: string, palmId: string) {
  const existing = await prisma.datePalm.findUnique({ where: { id: palmId } });
  if (!existing) throw notFound();
  await getOwnedPlot(userId, existing.plotId);
  return prisma.$transaction(async (tx) => {
    await tx.datePalm.delete({ where: { id: palmId } });
    await audit(userId, "PALM_DELETE", "DatePalm", palmId, tx);
  });
}

// ---- palm groups ----
export async function listPalmGroups(userId: string, plotId: string) {
  await getOwnedPlot(userId, plotId);
  return prisma.palmGroup.findMany({
    where: { plotId },
    include: { cultivar: true, _count: { select: { palms: true } } },
    orderBy: { createdAt: "desc" },
  });
}
export async function createPalmGroup(userId: string, plotId: string, input: PalmGroupInput) {
  await getOwnedPlot(userId, plotId);
  await assertCultivarExists(input.cultivarId);
  return prisma.$transaction(async (tx) => {
    const group = await tx.palmGroup.create({
      data: {
        plotId,
        cultivarId: input.cultivarId || null,
        label: input.label,
        count: input.count ?? null,
        ageYears: input.ageYears ?? null,
        ageStatus: ageStatusFor(input.ageYears, input.ageStatus),
        plantingDate: toDateOrNull(input.plantingDate),
        notes: input.notes || null,
      },
    });
    await audit(userId, "PALM_GROUP_CREATE", "PalmGroup", group.id, tx);
    return group;
  });
}
export async function updatePalmGroup(userId: string, groupId: string, input: PalmGroupInput) {
  const existing = await prisma.palmGroup.findUnique({ where: { id: groupId } });
  if (!existing) throw notFound();
  await getOwnedPlot(userId, existing.plotId);
  await assertCultivarExists(input.cultivarId);
  return prisma.$transaction(async (tx) => {
    const group = await tx.palmGroup.update({
      where: { id: groupId },
      data: {
        cultivarId: input.cultivarId || null,
        label: input.label,
        count: input.count ?? null,
        ageYears: input.ageYears ?? null,
        ageStatus: ageStatusFor(input.ageYears, input.ageStatus),
        plantingDate: toDateOrNull(input.plantingDate),
        notes: input.notes || null,
      },
    });
    await audit(userId, "PALM_GROUP_UPDATE", "PalmGroup", group.id, tx);
    return group;
  });
}
export async function deletePalmGroup(userId: string, groupId: string) {
  const existing = await prisma.palmGroup.findUnique({ where: { id: groupId } });
  if (!existing) throw notFound();
  await getOwnedPlot(userId, existing.plotId);
  const members = await prisma.datePalm.count({ where: { groupId } });
  if (members > 0) throw conflict("GROUP_HAS_PALMS", "palmGroups.hasPalms");
  return prisma.$transaction(async (tx) => {
    await tx.palmGroup.delete({ where: { id: groupId } });
    await audit(userId, "PALM_GROUP_DELETE", "PalmGroup", groupId, tx);
  });
}

// ---- dashboard (real counts only) ----
export async function getDashboardStats(userId: string) {
  const ownedPlot = { farm: { ownerId: userId, isActive: true } } as const;
  const [farms, plots, individualPalms, groupAgg, groupsUnknown] = await Promise.all([
    prisma.farm.count({ where: { ownerId: userId, isActive: true } }),
    prisma.plot.count({ where: { ...ownedPlot, isActive: true } }),
    prisma.datePalm.count({ where: { plot: ownedPlot } }),
    prisma.palmGroup.aggregate({ where: { plot: ownedPlot }, _sum: { count: true } }),
    prisma.palmGroup.count({ where: { plot: ownedPlot, count: null } }),
  ]);
  return {
    farms,
    plots,
    individualPalms,
    groupPalms: groupAgg._sum.count ?? 0,
    groupsWithUnknownCount: groupsUnknown,
  };
}
