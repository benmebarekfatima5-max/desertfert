import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db";
import { EQUIVALENT_WEIGHTS, computeSarMmolc } from "@/domain/units";
import { getOwnedPlot, notFound, badRequest, conflict, ServiceError } from "./farm.service";
import type { SoilAnalysisInput, WaterAnalysisInput } from "@/lib/validation";

export { getOwnedPlot } from "./farm.service";

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

async function auditTx(tx: Tx, userId: string, action: string, entityType: string, entityId: string) {
  await tx.auditLog.create({ data: { userId, action, entityType, entityId } });
}

const statusMismatch = () => badRequest("STATUS_VALUE_MISMATCH", "labs.statusMismatch");

/** Invariant: value null <=> status MISSING; present value needs a real status. */
function pairStatus(
  value: number | null | undefined,
  status: string | undefined,
): string {
  if (value === null || value === undefined) {
    if (status && status !== "MISSING") throw statusMismatch();
    return "MISSING";
  }
  if (status === "MISSING") throw statusMismatch();
  return status ?? "MEASURED";
}
function textPairStatus(value: string | null | undefined, status: string | undefined): string {
  const has = typeof value === "string" && value.trim() !== "";
  if (!has) {
    if (status && status !== "MISSING") throw statusMismatch();
    return "MISSING";
  }
  if (status === "MISSING") throw statusMismatch();
  return status ?? "MEASURED";
}
function clean(v: string | undefined | null): string | null {
  const s = v?.trim();
  return s ? s : null;
}
function toDate(iso: string): Date {
  const d = new Date(`${iso}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) throw badRequest("INVALID_DATE", "labs.invalidDate");
  // Audit fix (W4): reject implausible future sampling dates (+48h TZ grace).
  if (d.getTime() > Date.now() + 48 * 60 * 60 * 1000) {
    throw badRequest("INVALID_DATE", "labs.invalidDate");
  }
  return d;
}

// ---------------- SAR resolution (shared soil/water) ----------------
export const SAR_FORMULA_VERSION = "SARv1";
type IonKey = "NA" | "CA" | "MG" | "CL" | "HCO3" | "SO4";
const ION_EQUIV: Record<IonKey, number> = {
  NA: EQUIVALENT_WEIGHTS.NA,
  CA: EQUIVALENT_WEIGHTS.CA,
  MG: EQUIVALENT_WEIGHTS.MG,
  CL: 35.45,
  HCO3: 61.02,
  SO4: 48.03,
};

export function ionToMmolc(
  ion: "NA" | "CA" | "MG" | "CL" | "HCO3" | "SO4",
  value: number,
  unit: string | null | undefined,
): number | null {
  if (!unit) return null;
  if (unit === "mmolc/L" || unit === "meq/L") return value;
  if (unit === "mg/L") return value / ION_EQUIV[ion];
  return null; // mmol/L, ppm, unknown: incompatible — never guessed
}

type Ion = { value?: number | null; status?: string; unit?: string };
function describeIon(ion: Ion, equivIon: IonKey) {
  const v = ion.value ?? null;
  return {
    value: v,
    unit: ion.unit ?? null,
    status: pairStatus(v, ion.status),
    mmolc: v === null ? null : ionToMmolc(equivIon, v, ion.unit),
  };
}

function resolveSar(input: {
  sar?: number | null;
  sarStatus?: string;
  sarSource?: "LAB" | "COMPUTED";
  na: Ion;
  ca: Ion;
  mg: Ion;
  context?: Record<string, unknown>;
}) {
  const sarStatus = pairStatus(input.sar ?? null, input.sarStatus);
  const na = describeIon(input.na, "NA");
  const ca = describeIon(input.ca, "CA");
  const mg = describeIon(input.mg, "MG");
  const snapshot = {
    inputs: { na, ca, mg },
    ...(input.context ? { context: input.context } : {}),
  };

  if (input.sarSource === "LAB" || (input.sar != null && !input.sarSource)) {
    if (input.sar == null) throw badRequest("SAR_LAB_VALUE_REQUIRED", "labs.sarLabValueRequired");
    return {
      sar: input.sar,
      sarStatus: sarStatus === "MISSING" ? "MEASURED" : sarStatus,
      sarSource: "LAB" as const,
      sarFormulaVersion: null as string | null,
      sarInputsJson: JSON.stringify({ mode: "LAB", ...snapshot }),
    };
  }

  const missing = [na, ca, mg].some((i) => i.value === null || i.status === "MISSING");
  if (missing) {
    return {
      sar: null as number | null,
      sarStatus: "MISSING",
      sarSource: null as string | null,
      sarFormulaVersion: null as string | null,
      sarInputsJson: JSON.stringify({ mode: "NOT_COMPUTED", reason: "MISSING_ION", ...snapshot }),
    };
  }
  if ([na, ca, mg].some((i) => i.mmolc === null)) {
    return {
      sar: null as number | null,
      sarStatus: "MISSING",
      sarSource: null as string | null,
      sarFormulaVersion: null as string | null,
      sarInputsJson: JSON.stringify({ mode: "NOT_COMPUTED", reason: "INCOMPATIBLE_UNITS", ...snapshot }),
    };
  }
  const computed = computeSarMmolc(na.mmolc, ca.mmolc, mg.mmolc);
  if (computed === null) {
    return {
      sar: null as number | null,
      sarStatus: "MISSING",
      sarSource: null as string | null,
      sarFormulaVersion: null as string | null,
      sarInputsJson: JSON.stringify({ mode: "NOT_COMPUTED", reason: "ZERO_DIVISOR", ...snapshot }),
    };
  }
  const allMeasured = [na, ca, mg].every((i) => i.status === "MEASURED");
  return {
    sar: computed,
    sarStatus: allMeasured ? "MEASURED" : "ESTIMATED",
    sarSource: "COMPUTED" as const,
    sarFormulaVersion: SAR_FORMULA_VERSION,
    sarInputsJson: JSON.stringify({ mode: "COMPUTED", formulaVersion: SAR_FORMULA_VERSION, ...snapshot }),
  };
}

// ---------------- soil normalization ----------------
function normalizeSoil(input: SoilAnalysisInput) {
  const ecEStatus = pairStatus(input.ecE ?? null, input.ecEStatus);
  if (input.ecESource === "DERIVED_FROM_EC") {
    if (input.ecE == null || !clean(input.ecEDerivationNote)) {
      throw badRequest("ECE_DERIVATION_NOTE_REQUIRED", "labs.eceDerivationNoteRequired");
    }
  }
  const sar = resolveSar({
    sar: input.sar, sarStatus: input.sarStatus, sarSource: input.sarSource,
    na: { value: input.sodium, status: input.sodiumStatus, unit: input.sodiumUnit },
    ca: { value: input.calcium, status: input.calciumStatus, unit: input.calciumUnit },
    mg: { value: input.magnesium, status: input.magnesiumStatus, unit: input.magnesiumUnit },
    context: { ecMethod: input.ecMethod ?? null, extractionRatio: clean(input.extractionRatio) },
  });
  return {
    sampledAt: toDate(input.sampledAt),
    labName: clean(input.labName), reportRef: clean(input.reportRef), notes: clean(input.notes),
    ecValue: input.ecValue ?? null,
    ecStatus: pairStatus(input.ecValue ?? null, input.ecStatus),
    ecUnit: input.ecValue != null ? (input.ecUnit ?? "dS/m") : clean(input.ecUnit),
    ecMethod: input.ecMethod ?? null,
    extractionRatio: clean(input.extractionRatio),
    ecE: input.ecE ?? null, ecEStatus,
    ecEUnit: input.ecE != null ? (input.ecEUnit ?? "dS/m") : clean(input.ecEUnit),
    ecESource: input.ecE != null ? (input.ecESource ?? "MEASURED") : null,
    ecEDerivationNote: clean(input.ecEDerivationNote),
    ph: input.ph ?? null, phStatus: pairStatus(input.ph ?? null, input.phStatus),
    phMethod: clean(input.phMethod),
    organicMatterPct: input.organicMatterPct ?? null,
    organicMatterStatus: pairStatus(input.organicMatterPct ?? null, input.organicMatterStatus),
    organicMatterUnit: input.organicMatterPct != null ? (input.organicMatterUnit ?? "%") : clean(input.organicMatterUnit),
    textureClass: clean(input.textureClass),
    textureStatus: textPairStatus(clean(input.textureClass), input.textureStatus),
    textureNote: clean(input.textureNote),
    availableN: input.availableN ?? null,
    availableNStatus: pairStatus(input.availableN ?? null, input.availableNStatus),
    availableNUnit: clean(input.availableNUnit), nitrogenMethod: clean(input.nitrogenMethod),
    availableP: input.availableP ?? null,
    availablePStatus: pairStatus(input.availableP ?? null, input.availablePStatus),
    availablePUnit: clean(input.availablePUnit), phosphorusMethod: clean(input.phosphorusMethod),
    availableK: input.availableK ?? null,
    availableKStatus: pairStatus(input.availableK ?? null, input.availableKStatus),
    availableKUnit: clean(input.availableKUnit), potassiumMethod: clean(input.potassiumMethod),
    calcium: input.calcium ?? null,
    calciumStatus: pairStatus(input.calcium ?? null, input.calciumStatus),
    calciumUnit: clean(input.calciumUnit),
    magnesium: input.magnesium ?? null,
    magnesiumStatus: pairStatus(input.magnesium ?? null, input.magnesiumStatus),
    magnesiumUnit: clean(input.magnesiumUnit),
    sodium: input.sodium ?? null,
    sodiumStatus: pairStatus(input.sodium ?? null, input.sodiumStatus),
    sodiumUnit: clean(input.sodiumUnit),
    chloride: input.chloride ?? null,
    chlorideStatus: pairStatus(input.chloride ?? null, input.chlorideStatus),
    chlorideUnit: clean(input.chlorideUnit),
    sar: sar.sar, sarStatus: sar.sarStatus, sarSource: sar.sarSource,
    sarFormulaVersion: sar.sarFormulaVersion, sarInputsJson: sar.sarInputsJson,
    samplingDepthCm: input.samplingDepthCm ?? null,
    samplingDepthStatus: pairStatus(input.samplingDepthCm ?? null, input.samplingDepthStatus),
  };
}

function normalizeWater(input: WaterAnalysisInput) {
  const sar = resolveSar({
    sar: input.sar, sarStatus: input.sarStatus, sarSource: input.sarSource,
    na: { value: input.sodium, status: input.sodiumStatus, unit: input.sodiumUnit },
    ca: { value: input.calcium, status: input.calciumStatus, unit: input.calciumUnit },
    mg: { value: input.magnesium, status: input.magnesiumStatus, unit: input.magnesiumUnit },
  });
  return {
    sampledAt: toDate(input.sampledAt),
    labName: clean(input.labName), reportRef: clean(input.reportRef), notes: clean(input.notes),
    ecW: input.ecW ?? null, ecWStatus: pairStatus(input.ecW ?? null, input.ecWStatus),
    ecWUnit: input.ecW != null ? (input.ecWUnit ?? "dS/m") : clean(input.ecWUnit),
    ph: input.ph ?? null, phStatus: pairStatus(input.ph ?? null, input.phStatus),
    phMethod: clean(input.phMethod),
    sodium: input.sodium ?? null,
    sodiumStatus: pairStatus(input.sodium ?? null, input.sodiumStatus), sodiumUnit: clean(input.sodiumUnit),
    calcium: input.calcium ?? null,
    calciumStatus: pairStatus(input.calcium ?? null, input.calciumStatus), calciumUnit: clean(input.calciumUnit),
    magnesium: input.magnesium ?? null,
    magnesiumStatus: pairStatus(input.magnesium ?? null, input.magnesiumStatus), magnesiumUnit: clean(input.magnesiumUnit),
    chloride: input.chloride ?? null,
    chlorideStatus: pairStatus(input.chloride ?? null, input.chlorideStatus), chlorideUnit: clean(input.chlorideUnit),
    bicarbonate: input.bicarbonate ?? null,
    bicarbonateStatus: pairStatus(input.bicarbonate ?? null, input.bicarbonateStatus), bicarbonateUnit: clean(input.bicarbonateUnit),
    sulfate: input.sulfate ?? null,
    sulfateStatus: pairStatus(input.sulfate ?? null, input.sulfateStatus), sulfateUnit: clean(input.sulfateUnit),
    sar: sar.sar, sarStatus: sar.sarStatus, sarSource: sar.sarSource,
    sarFormulaVersion: sar.sarFormulaVersion, sarInputsJson: sar.sarInputsJson,
  };
}

// ---------------- soil CRUD (create + correct-by-new-record) ----------------
export async function listSoilAnalyses(userId: string, plotId: string) {
  await getOwnedPlot(userId, plotId);
  return prisma.soilAnalysis.findMany({
    where: { plotId },
    include: {
      attachments: { select: { id: true } },
      supersededBy: { select: { id: true } },
      supersedes: { select: { id: true } },
    },
    orderBy: [{ sampledAt: "desc" }, { createdAt: "desc" }],
  });
}

export async function getSoilAnalysis(userId: string, id: string) {
  const rec = await prisma.soilAnalysis.findUnique({
    where: { id },
    include: {
      plot: { include: { farm: true } },
      attachments: true,
      supersededBy: { select: { id: true } },
      supersedes: { select: { id: true } },
    },
  });
  if (!rec || rec.plot.farm.ownerId !== userId || !rec.plot.isActive || !rec.plot.farm.isActive) {
    throw notFound();
  }
  return rec;
}

export async function createSoilAnalysis(userId: string, plotId: string, input: SoilAnalysisInput) {
  await getOwnedPlot(userId, plotId);
  const data = normalizeSoil(input);
  return prisma.$transaction(async (tx) => {
    const rec = await tx.soilAnalysis.create({ data: { plotId, ...data } });
    await auditTx(tx, userId, "SOIL_ANALYSIS_CREATE", "SoilAnalysis", rec.id);
    return rec;
  });
}

/** Correction = new historical row superseding the old one. Old row preserved. */
export async function correctSoilAnalysis(userId: string, analysisId: string, input: SoilAnalysisInput) {
  const old = await getSoilAnalysis(userId, analysisId);
  if (old.supersededBy.length > 0) throw conflict("ALREADY_SUPERSEDED", "labs.alreadySuperseded");
  const data = normalizeSoil(input);
  return prisma.$transaction(async (tx) => {
    const rec = await tx.soilAnalysis.create({
      data: { plotId: old.plotId, supersedesId: old.id, ...data },
    });
    await auditTx(tx, userId, "SOIL_ANALYSIS_CORRECT", "SoilAnalysis", rec.id);
    return rec;
  });
}

// ---------------- water CRUD ----------------
export async function listWaterAnalyses(userId: string, plotId: string) {
  await getOwnedPlot(userId, plotId);
  return prisma.waterAnalysis.findMany({
    where: { plotId },
    include: {
      attachments: { select: { id: true } },
      supersededBy: { select: { id: true } },
      supersedes: { select: { id: true } },
    },
    orderBy: [{ sampledAt: "desc" }, { createdAt: "desc" }],
  });
}

export async function getWaterAnalysis(userId: string, id: string) {
  const rec = await prisma.waterAnalysis.findUnique({
    where: { id },
    include: {
      plot: { include: { farm: true } },
      attachments: true,
      supersededBy: { select: { id: true } },
      supersedes: { select: { id: true } },
    },
  });
  if (!rec || rec.plot.farm.ownerId !== userId || !rec.plot.isActive || !rec.plot.farm.isActive) {
    throw notFound();
  }
  return rec;
}

export async function createWaterAnalysis(userId: string, plotId: string, input: WaterAnalysisInput) {
  await getOwnedPlot(userId, plotId);
  const data = normalizeWater(input);
  return prisma.$transaction(async (tx) => {
    const rec = await tx.waterAnalysis.create({ data: { plotId, ...data } });
    await auditTx(tx, userId, "WATER_ANALYSIS_CREATE", "WaterAnalysis", rec.id);
    return rec;
  });
}

export async function correctWaterAnalysis(userId: string, analysisId: string, input: WaterAnalysisInput) {
  const old = await getWaterAnalysis(userId, analysisId);
  if (old.supersededBy.length > 0) throw conflict("ALREADY_SUPERSEDED", "labs.alreadySuperseded");
  const data = normalizeWater(input);
  return prisma.$transaction(async (tx) => {
    const rec = await tx.waterAnalysis.create({
      data: { plotId: old.plotId, supersedesId: old.id, ...data },
    });
    await auditTx(tx, userId, "WATER_ANALYSIS_CORRECT", "WaterAnalysis", rec.id);
    return rec;
  });
}

// ---------------- comparison ----------------
type ParamRow = {
  key: string;
  a: { value: number | null; unit: string | null; status: string; method: string | null };
  b: { value: number | null; unit: string | null; status: string; method: string | null };
  comparable: boolean;
  reason: string;
  delta: number | null;
  canonicalUnit: string | null;
};
const normMethod = (m: string | null) => (m ? m.trim().toLowerCase() : null);
const isUnknownMethod = (m: string | null) => !m || m === "unknown";

function compareRow(
  key: string,
  a: ParamRow["a"],
  b: ParamRow["b"],
  norm: ((v: number, unit: string | null) => number | null) | null,
  canonicalUnit: string | null,
): ParamRow {
  const base = { key, a, b, canonicalUnit };
  if (a.value === null || b.value === null || a.status === "MISSING" || b.status === "MISSING") {
    return { ...base, comparable: false, reason: "MISSING_VALUE", delta: null };
  }
  let na: number | null;
  let nb: number | null;
  if (norm === null) {
    // No conversion defined for this parameter: units must match exactly.
    if (a.unit !== b.unit) {
      return { ...base, comparable: false, reason: "INCOMPATIBLE_UNITS", delta: null };
    }
    na = a.value;
    nb = b.value;
  } else {
    na = norm(a.value, a.unit);
    nb = norm(b.value, b.unit);
  }
  if (na === null || nb === null) {
    return { ...base, comparable: false, reason: "INCOMPATIBLE_UNITS", delta: null };
  }
  const ma = normMethod(a.method);
  const mb = normMethod(b.method);
  const aUnknown = isUnknownMethod(ma);
  const bUnknown = isUnknownMethod(mb);
  if (!aUnknown && !bUnknown && ma !== mb) {
    return { ...base, comparable: false, reason: "DIFFERENT_METHOD", delta: null };
  }
  if (aUnknown !== bUnknown) {
    return { ...base, comparable: false, reason: "METHOD_UNKNOWN_ONE_SIDE", delta: null };
  }
  return { ...base, comparable: true, reason: aUnknown ? "OK_METHOD_UNKNOWN" : "OK", delta: nb - na };
}

function pickPair<T extends { id: string; sampledAt: Date; createdAt: Date; supersededBy: { id: string }[] }>(
  list: T[],
  aId?: string,
  bId?: string,
): [T, T] | [T] | [] {
  const byId = new Map(list.map((x) => [x.id, x]));
  const pick = (id?: string) => (id ? byId.get(id) : undefined);
  let pa = pick(aId);
  let pb = pick(bId);
  if (!pa || !pb) {
    const current = list.filter((x) => x.supersededBy.length === 0);
    const sorted = [...current].sort(
      (x, y) => x.sampledAt.getTime() - y.sampledAt.getTime() || x.createdAt.getTime() - y.createdAt.getTime(),
    );
    const lastTwo = sorted.slice(-2);
    if (lastTwo.length < 2) return lastTwo as [T] | [];
    [pa, pb] = lastTwo;
  }
  const pair = [pa, pb].sort(
    (x, y) => x.sampledAt.getTime() - y.sampledAt.getTime() || x.createdAt.getTime() - y.createdAt.getTime(),
  );
  return pair as [T, T];
}

export async function compareSoilAnalyses(userId: string, plotId: string, aId?: string, bId?: string) {
  const list = await listSoilAnalyses(userId, plotId);
  const pair = pickPair(list, aId, bId);
  if (pair.length < 2) return { analyses: pair, rows: [] as ParamRow[] };
  const a = pair[0]!;
  const b = pair[1]!;
    const ecNorm = (v: number, u: string | null) => (u === "dS/m" || u === "mS/cm" ? v : null);
  const rows: ParamRow[] = [
    compareRow("ec", { value: a.ecValue, unit: a.ecUnit, status: a.ecStatus, method: `${a.ecMethod ?? ""}|${a.extractionRatio ?? ""}` },
      { value: b.ecValue, unit: b.ecUnit, status: b.ecStatus, method: `${b.ecMethod ?? ""}|${b.extractionRatio ?? ""}` }, ecNorm, "dS/m"),
    compareRow("ecE", { value: a.ecE, unit: a.ecEUnit, status: a.ecEStatus, method: a.ecESource },
      { value: b.ecE, unit: b.ecEUnit, status: b.ecEStatus, method: b.ecESource }, ecNorm, "dS/m"),
    compareRow("ph", { value: a.ph, unit: null, status: a.phStatus, method: a.phMethod },
      { value: b.ph, unit: null, status: b.phStatus, method: b.phMethod }, null, "pH"),
    compareRow("organicMatter",
      { value: a.organicMatterPct, unit: a.organicMatterUnit, status: a.organicMatterStatus, method: null },
      { value: b.organicMatterPct, unit: b.organicMatterUnit, status: b.organicMatterStatus, method: null },
      (v, u) => (u === "%" ? v : u === "g/kg" ? v / 10 : null), "%"),
    compareRow("availableN", { value: a.availableN, unit: a.availableNUnit, status: a.availableNStatus, method: a.nitrogenMethod },
      { value: b.availableN, unit: b.availableNUnit, status: b.availableNStatus, method: b.nitrogenMethod }, null, null),
    compareRow("availableP", { value: a.availableP, unit: a.availablePUnit, status: a.availablePStatus, method: a.phosphorusMethod },
      { value: b.availableP, unit: b.availablePUnit, status: b.availablePStatus, method: b.phosphorusMethod }, null, null),
    compareRow("availableK", { value: a.availableK, unit: a.availableKUnit, status: a.availableKStatus, method: a.potassiumMethod },
      { value: b.availableK, unit: b.availableKUnit, status: b.availableKStatus, method: b.potassiumMethod }, null, null),
    compareRow("calcium", { value: a.calcium, unit: a.calciumUnit, status: a.calciumStatus, method: null },
      { value: b.calcium, unit: b.calciumUnit, status: b.calciumStatus, method: null }, null, null),
    compareRow("magnesium", { value: a.magnesium, unit: a.magnesiumUnit, status: a.magnesiumStatus, method: null },
      { value: b.magnesium, unit: b.magnesiumUnit, status: b.magnesiumStatus, method: null }, null, null),
    compareRow("sodium", { value: a.sodium, unit: a.sodiumUnit, status: a.sodiumStatus, method: null },
      { value: b.sodium, unit: b.sodiumUnit, status: b.sodiumStatus, method: null }, null, null),
    compareRow("chloride", { value: a.chloride, unit: a.chlorideUnit, status: a.chlorideStatus, method: null },
      { value: b.chloride, unit: b.chlorideUnit, status: b.chlorideStatus, method: null }, null, null),
    compareRow("sar", { value: a.sar, unit: null, status: a.sarStatus, method: a.sarSource },
      { value: b.sar, unit: null, status: b.sarStatus, method: b.sarSource }, null, "SAR"),
  ];
  return { analyses: pair, rows };
}

export async function compareWaterAnalyses(userId: string, plotId: string, aId?: string, bId?: string) {
  const list = await listWaterAnalyses(userId, plotId);
  const pair = pickPair(list, aId, bId);
  if (pair.length < 2) return { analyses: pair, rows: [] as ParamRow[] };
  const a = pair[0]!;
  const b = pair[1]!;
  const ionNorm = (ion: keyof typeof ION_EQUIV) => (v: number, u: string | null) => ionToMmolc(ion, v, u);
    const rows: ParamRow[] = [
    compareRow("ecW", { value: a.ecW, unit: a.ecWUnit ?? "dS/m", status: a.ecWStatus, method: null },
      { value: b.ecW, unit: b.ecWUnit ?? "dS/m", status: b.ecWStatus, method: null },
      (v, u) => (u === "dS/m" || u === "mS/cm" ? v : null), "dS/m"),
    compareRow("ph", { value: a.ph, unit: null, status: a.phStatus, method: a.phMethod },
      { value: b.ph, unit: null, status: b.phStatus, method: b.phMethod }, null, "pH"),
    compareRow("sodium", { value: a.sodium, unit: a.sodiumUnit, status: a.sodiumStatus, method: null },
      { value: b.sodium, unit: b.sodiumUnit, status: b.sodiumStatus, method: null }, ionNorm("NA"), "mmolc/L"),
    compareRow("calcium", { value: a.calcium, unit: a.calciumUnit, status: a.calciumStatus, method: null },
      { value: b.calcium, unit: b.calciumUnit, status: b.calciumStatus, method: null }, ionNorm("CA"), "mmolc/L"),
    compareRow("magnesium", { value: a.magnesium, unit: a.magnesiumUnit, status: a.magnesiumStatus, method: null },
      { value: b.magnesium, unit: b.magnesiumUnit, status: b.magnesiumStatus, method: null }, ionNorm("MG"), "mmolc/L"),
    compareRow("chloride", { value: a.chloride, unit: a.chlorideUnit, status: a.chlorideStatus, method: null },
      { value: b.chloride, unit: b.chlorideUnit, status: b.chlorideStatus, method: null }, ionNorm("CL"), "mmolc/L"),
    compareRow("bicarbonate", { value: a.bicarbonate, unit: a.bicarbonateUnit, status: a.bicarbonateStatus, method: null },
      { value: b.bicarbonate, unit: b.bicarbonateUnit, status: b.bicarbonateStatus, method: null }, ionNorm("HCO3"), "mmolc/L"),
    compareRow("sulfate", { value: a.sulfate, unit: a.sulfateUnit, status: a.sulfateStatus, method: null },
      { value: b.sulfate, unit: b.sulfateUnit, status: b.sulfateStatus, method: null }, ionNorm("SO4"), "mmolc/L"),
    compareRow("sar", { value: a.sar, unit: null, status: a.sarStatus, method: a.sarSource },
      { value: b.sar, unit: null, status: b.sarStatus, method: b.sarSource }, null, "SAR"),
  ];
  return { analyses: pair, rows };
}

// ---------------- attachments (secure local storage) ----------------
const UPLOAD_ROOT = path.join(process.cwd(), "uploads");
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const KIND_TO_MIME: Record<string, { exts: string[]; mime: string; ext: string }> = {
  pdf: { exts: [".pdf"], mime: "application/pdf", ext: ".pdf" },
  png: { exts: [".png"], mime: "image/png", ext: ".png" },
  jpeg: { exts: [".jpg", ".jpeg"], mime: "image/jpeg", ext: ".jpg" },
  webp: { exts: [".webp"], mime: "image/webp", ext: ".webp" },
};

export function sniffKind(buf: Buffer): string | null {
  if (buf.length >= 5 && buf.subarray(0, 5).toString("latin1") === "%PDF-") return "pdf";
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "png";
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("latin1") === "RIFF" &&
    buf.subarray(8, 12).toString("latin1") === "WEBP"
  ) return "webp";
  return null;
}

export type LabKind = "soil" | "water";

export async function attachLabFile(
  userId: string,
  kind: LabKind,
  analysisId: string,
  file: { name: string; buffer: Buffer },
) {
  const analysis = kind === "soil"
    ? await getSoilAnalysis(userId, analysisId)
    : await getWaterAnalysis(userId, analysisId);
  if (file.buffer.length === 0) throw badRequest("FILE_EMPTY", "labs.fileEmpty");
  if (file.buffer.length > MAX_ATTACHMENT_BYTES) {
    throw new ServiceError(413, "FILE_TOO_LARGE", "labs.fileTooLarge");
  }
  const sniffed = sniffKind(file.buffer);
  const ext = path.extname(file.name).toLowerCase();
  if (!sniffed || !KIND_TO_MIME[sniffed].exts.includes(ext)) {
    throw badRequest("FILE_TYPE_INVALID", "labs.fileTypeInvalid");
  }
  const canonical = KIND_TO_MIME[sniffed];
  const storagePath = path.posix.join(userId, `${randomUUID()}${canonical.ext}`);
  const absPath = path.join(UPLOAD_ROOT, storagePath);
  await mkdir(path.dirname(absPath), { recursive: true });
  await writeFile(absPath, file.buffer);

  const safeName = path.basename(file.name).slice(0, 200) || `report${canonical.ext}`;
  try {
    return await prisma.$transaction(async (tx) => {
      const att = await tx.labAttachment.create({
        data: {
          soilAnalysisId: kind === "soil" ? analysis.id : null,
          waterAnalysisId: kind === "water" ? analysis.id : null,
          uploadedById: userId,
          fileName: safeName,
          mimeType: canonical.mime,
          sizeBytes: file.buffer.length,
          storagePath,
        },
      });
      await auditTx(tx, userId, "LAB_ATTACHMENT_CREATE", "LabAttachment", att.id);
      return att;
    });
  } catch (err) {
    await unlink(absPath).catch(() => undefined);
    throw err;
  }
}

async function getOwnedAttachment(userId: string, attachmentId: string) {
  const att = await prisma.labAttachment.findUnique({
    where: { id: attachmentId },
    include: {
      soilAnalysis: { include: { plot: { include: { farm: true } } } },
      waterAnalysis: { include: { plot: { include: { farm: true } } } },
    },
  });
  const ownerId = att?.soilAnalysis?.plot.farm.ownerId ?? att?.waterAnalysis?.plot.farm.ownerId;
  if (!att || ownerId !== userId) throw notFound();
  return att;
}

function insideUploads(absPath: string): boolean {
  return absPath === UPLOAD_ROOT || absPath.startsWith(UPLOAD_ROOT + path.sep);
}

export async function readAttachment(userId: string, attachmentId: string) {
  const att = await getOwnedAttachment(userId, attachmentId);
  const absPath = path.join(UPLOAD_ROOT, att.storagePath);
  if (!insideUploads(absPath)) throw notFound();
  const buffer = await readFile(absPath).catch(() => null);
  if (!buffer) throw notFound();
  return { attachment: att, buffer };
}

export async function deleteAttachment(userId: string, attachmentId: string) {
  const att = await getOwnedAttachment(userId, attachmentId);
  await prisma.$transaction(async (tx) => {
    await tx.labAttachment.delete({ where: { id: att.id } });
    await auditTx(tx, userId, "LAB_ATTACHMENT_DELETE", "LabAttachment", att.id);
  });
  const absPath = path.join(UPLOAD_ROOT, att.storagePath);
  if (insideUploads(absPath)) await unlink(absPath).catch(() => undefined);
}
