import { prisma } from "@/lib/db";
import { badRequest, conflict, forbidden, notFound } from "./farm.service";
import { ensureDatePalmCropModule } from "./farm.service";
import type { FertilizerInput, ReferenceInput, RuleInput } from "@/lib/validation";
import { APPROVED_RULE_STATUSES } from "@/lib/validation";

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];
async function auditTx(tx: Tx, userId: string, action: string, entityType: string, entityId: string) {
  await tx.auditLog.create({ data: { userId, action, entityType, entityId } });
}
function assertAdmin(role: string) {
  if (role !== "ADMIN") throw forbidden();
}
function clean(v: string | undefined | null): string | null {
  const s = v?.trim();
  return s ? s : null;
}
const isAdmin = (role: string) => role === "ADMIN";

// ---------------- fertilizers ----------------
export const FERTILIZER_VERIFIED = "VERIFIED";

function validateFertilizerComposition(input: FertilizerInput) {
  const pcts = [input.nPct, input.p2o5Pct, input.k2oPct, input.caPct, input.mgPct, input.sPct]
    .filter((v): v is number => v !== null && v !== undefined);
  if (input.percentageBasis === "MASS_PCT") {
    const sum = pcts.reduce((a, b) => a + b, 0);
    if (sum > 100.0001) {
      throw badRequest("COMPOSITION_SUM_EXCEEDS_100", "knowledge.compositionSumExceeds100");
    }
  }
  if (input.percentageBasis === "MASS_VOLUME" && pcts.length > 0) {
    throw badRequest("BASIS_MISMATCH", "knowledge.basisMismatch");
  }
}

function fertilizerData(input: FertilizerInput) {
  return {
    commercialName: input.commercialName,
    manufacturer: clean(input.manufacturer),
    category: input.category,
    formulation: clean(input.formulation),
    physicalForm: input.physicalForm,
    percentageBasis: input.percentageBasis,
    nPct: input.nPct ?? null, p2o5Pct: input.p2o5Pct ?? null, k2oPct: input.k2oPct ?? null,
    caPct: input.caPct ?? null, mgPct: input.mgPct ?? null, sPct: input.sPct ?? null,
    nGPerL: input.nGPerL ?? null, p2o5GPerL: input.p2o5GPerL ?? null, k2oGPerL: input.k2oGPerL ?? null,
    densityValue: input.densityValue ?? null, densityUnit: clean(input.densityUnit),
    micronutrientsNote: clean(input.micronutrientsNote),
    nutrientForms: clean(input.nutrientForms),
    compositionNote: clean(input.compositionNote),
    solubility: clean(input.solubility),
    applicationMethod: clean(input.applicationMethod),
    sourceDocument: clean(input.sourceDocument),
    notes: clean(input.notes),
  };
}

export async function listFertilizersForUser(
  role: string,
  filters: { q?: string; category?: string; verificationStatus?: string } = {},
) {
  const where: Record<string, unknown> = { isActive: true };
  if (!isAdmin(role)) {
    where.verificationStatus = FERTILIZER_VERIFIED;
  } else if (filters.verificationStatus) {
    where.verificationStatus = filters.verificationStatus;
  }
  if (filters.category) where.category = filters.category;
  if (filters.q) {
    where.OR = [
      { commercialName: { contains: filters.q } },
      { manufacturer: { contains: filters.q } },
    ];
  }
  return prisma.fertilizer.findMany({ where: where as never, orderBy: { commercialName: "asc" } });
}

export async function getFertilizerForUser(role: string, id: string) {
  const f = await prisma.fertilizer.findUnique({ where: { id } });
  if (!f) throw notFound();
  // Admins can open deactivated records (to review and reactivate them).
  if (!isAdmin(role) && (!f.isActive || f.verificationStatus !== FERTILIZER_VERIFIED)) {
    throw notFound();
  }
  return f;
}

export async function createFertilizer(role: string, userId: string, input: FertilizerInput) {
  assertAdmin(role);
  validateFertilizerComposition(input);
  return prisma.$transaction(async (tx) => {
    const f = await tx.fertilizer.create({ data: fertilizerData(input) });
    await auditTx(tx, userId, "FERTILIZER_CREATE", "Fertilizer", f.id);
    return f;
  });
}

export async function updateFertilizer(role: string, userId: string, id: string, input: FertilizerInput) {
  assertAdmin(role);
  const existing = await prisma.fertilizer.findUnique({ where: { id } });
  if (!existing) throw notFound();
  validateFertilizerComposition(input);
  // Any edit invalidates approval until re-verified (same rule as agronomic rules).
  const revoke = existing.verificationStatus !== "UNVERIFIED";
  return prisma.$transaction(async (tx) => {
    const f = await tx.fertilizer.update({
      where: { id },
      data: {
        ...fertilizerData(input),
        ...(revoke ? { verificationStatus: "UNVERIFIED", verifiedById: null, verifiedAt: null } : {}),
      },
    });
    await auditTx(tx, userId, "FERTILIZER_UPDATE", "Fertilizer", f.id);
    return f;
  });
}

export async function setFertilizerVerification(
  role: string, userId: string, id: string,
  status: "VERIFIED" | "REJECTED" | "UNVERIFIED",
) {
  assertAdmin(role);
  const f = await prisma.fertilizer.findUnique({ where: { id } });
  if (!f) throw notFound();
  if (status === "VERIFIED" && !clean(f.sourceDocument)) {
    throw badRequest("SOURCE_REQUIRED", "knowledge.sourceRequired");
  }
  return prisma.$transaction(async (tx) => {
    const updated = await tx.fertilizer.update({
      where: { id },
      data: {
        verificationStatus: status,
        verifiedById: status === "VERIFIED" ? userId : null,
        verifiedAt: status === "VERIFIED" ? new Date() : null,
      },
    });
    await auditTx(tx, userId, "FERTILIZER_VERIFY", "Fertilizer", id);
    return updated;
  });
}

export async function setFertilizerActive(role: string, userId: string, id: string, isActive: boolean) {
  assertAdmin(role);
  const f = await prisma.fertilizer.findUnique({ where: { id } });
  if (!f) throw notFound();
  return prisma.$transaction(async (tx) => {
    const updated = await tx.fertilizer.update({ where: { id }, data: { isActive } });
    await auditTx(tx, userId, isActive ? "FERTILIZER_ACTIVATE" : "FERTILIZER_DEACTIVATE", "Fertilizer", id);
    return updated;
  });
}

// ---------------- scientific references ----------------
export const APPROVED_REFERENCE_STATUSES = ["VERIFIED_PUBLISHED", "LOCALLY_VALIDATED"] as const;

function referenceData(input: ReferenceInput) {
  return {
    title: clean(input.title),
    citationText: input.citationText,
    authors: clean(input.authors),
    year: input.year ?? null,
    publisherOrJournal: clean(input.publisherOrJournal),
    doiOrUrl: clean(input.doiOrUrl),
    sourceType: input.sourceType,
    language: clean(input.language),
    cropRelevance: clean(input.cropRelevance),
    geoRelevance: clean(input.geoRelevance),
    topics: clean(input.topics),
    applicabilityNote: clean(input.applicabilityNote),
    limitationsNote: clean(input.limitationsNote),
    notes: clean(input.notes),
  };
}

export async function listReferencesForUser(
  role: string,
  filters: { q?: string; sourceType?: string; verificationStatus?: string } = {},
) {
  const where: Record<string, unknown> = { isActive: true };
  if (!isAdmin(role)) {
    where.verificationStatus = { in: [...APPROVED_REFERENCE_STATUSES] };
  } else if (filters.verificationStatus) {
    where.verificationStatus = filters.verificationStatus;
  }
  if (filters.sourceType) where.sourceType = filters.sourceType;
  if (filters.q) {
    where.OR = [
      { title: { contains: filters.q } },
      { citationText: { contains: filters.q } },
      { authors: { contains: filters.q } },
      { topics: { contains: filters.q } },
    ];
  }
  return prisma.scientificReference.findMany({
    where: where as never,
    orderBy: [{ year: "desc" }, { createdAt: "desc" }],
  });
}

export async function getReferenceForUser(role: string, id: string) {
  const r = await prisma.scientificReference.findUnique({ where: { id } });
  if (!r) throw notFound();
  // Admins can open deactivated records (to review and reactivate them).
  if (
    !isAdmin(role) &&
    (!r.isActive || !APPROVED_REFERENCE_STATUSES.includes(r.verificationStatus as never))
  ) {
    throw notFound();
  }
  return r;
}

export async function createReference(role: string, userId: string, input: ReferenceInput) {
  assertAdmin(role);
  return prisma.$transaction(async (tx) => {
    const r = await tx.scientificReference.create({ data: referenceData(input) });
    await auditTx(tx, userId, "REFERENCE_CREATE", "ScientificReference", r.id);
    return r;
  });
}

export async function updateReference(role: string, userId: string, id: string, input: ReferenceInput) {
  assertAdmin(role);
  const existing = await getReferenceForUser(role, id);
  // Any edit invalidates approval until re-verified.
  const revoke = existing.verificationStatus !== "UNVERIFIED";
  return prisma.$transaction(async (tx) => {
    const r = await tx.scientificReference.update({
      where: { id },
      data: { ...referenceData(input), ...(revoke ? { verificationStatus: "UNVERIFIED" } : {}) },
    });
    await auditTx(tx, userId, "REFERENCE_UPDATE", "ScientificReference", r.id);
    return r;
  });
}

export async function setReferenceVerification(
  role: string, userId: string, id: string,
  status: (typeof import("@/lib/validation").REFERENCE_STATUSES)[number],
) {
  assertAdmin(role);
  await getReferenceForUser(role, id);
  return prisma.$transaction(async (tx) => {
    const r = await tx.scientificReference.update({
      where: { id }, data: { verificationStatus: status },
    });
    await auditTx(tx, userId, "REFERENCE_VERIFY", "ScientificReference", id);
    return r;
  });
}

export async function setReferenceActive(role: string, userId: string, id: string, isActive: boolean) {
  assertAdmin(role);
  await getReferenceForUser(role, id);
  return prisma.$transaction(async (tx) => {
    const r = await tx.scientificReference.update({ where: { id }, data: { isActive } });
    await auditTx(tx, userId, isActive ? "REFERENCE_ACTIVATE" : "REFERENCE_DEACTIVATE", "ScientificReference", id);
    return r;
  });
}

// ---------------- agronomic rules ----------------
async function assertReferencesExist(tx: Tx, referenceIds: string[]) {
  const found = await tx.scientificReference.findMany({
    where: { id: { in: referenceIds } },
    select: { id: true },
  });
  if (found.length !== new Set(referenceIds).size) {
    throw badRequest("INVALID_REFERENCE", "knowledge.invalidReference");
  }
}

async function assertApprovedReferences(tx: Tx, ruleId: string) {
  const links = await tx.ruleReference.findMany({
    where: { ruleId },
    include: { reference: true },
  });
  const hasApproved = links.some((l) =>
    APPROVED_REFERENCE_STATUSES.includes(l.reference.verificationStatus as never),
  );
  if (links.length === 0) throw badRequest("RULE_REFERENCE_REQUIRED", "knowledge.ruleReferenceRequired");
  if (!hasApproved) throw badRequest("RULE_REFERENCE_UNVERIFIED", "knowledge.ruleReferenceUnverified");
}

function ruleThresholdValid(input: RuleInput) {
  if (input.operator === "BETWEEN") {
    if (input.thresholdMin === null || input.thresholdMin === undefined ||
        input.thresholdMax === null || input.thresholdMax === undefined ||
        input.thresholdMin > input.thresholdMax) {
      throw badRequest("INVALID_THRESHOLDS", "knowledge.invalidThresholds");
    }
  } else if ((input.thresholdMin === null || input.thresholdMin === undefined) &&
             (input.thresholdMax === null || input.thresholdMax === undefined)) {
    throw badRequest("INVALID_THRESHOLDS", "knowledge.invalidThresholds");
  }
}

function ruleData(input: RuleInput, cropModuleId: string) {
  return {
    cropModuleId,
    code: input.code,
    titleAr: clean(input.titleAr),
    titleEn: clean(input.titleEn),
    description: clean(input.description),
    nutrient: clean(input.nutrient),
    growthStage: clean(input.growthStage),
    parameter: input.parameter,
    operator: input.operator,
    thresholdMin: input.thresholdMin ?? null,
    thresholdMax: input.thresholdMax ?? null,
    unit: input.unit,
    conditionsNote: clean(input.conditionsNote),
    limitationsNote: clean(input.limitationsNote),
    inputVariablesJson: clean(input.inputVariablesJson),
    conditionJson: clean(input.conditionJson),
    actionType: input.actionType,
    validFrom: input.validFrom ? new Date(`${input.validFrom}T00:00:00.000Z`) : null,
    validTo: input.validTo ? new Date(`${input.validTo}T00:00:00.000Z`) : null,
  };
}

export async function listRulesForUser(
  role: string,
  filters: { q?: string; verificationStatus?: string; parameter?: string } = {},
) {
  const where: Record<string, unknown> = { isActive: true };
  if (!isAdmin(role)) {
    where.verificationStatus = { in: [...APPROVED_RULE_STATUSES] };
  } else if (filters.verificationStatus) {
    where.verificationStatus = filters.verificationStatus;
  }
  if (filters.parameter) where.parameter = filters.parameter;
  if (filters.q) {
    where.OR = [
      { code: { contains: filters.q } },
      { titleEn: { contains: filters.q } },
      { titleAr: { contains: filters.q } },
      { description: { contains: filters.q } },
    ];
  }
  return prisma.recommendationRule.findMany({
    where: where as never,
    include: { ruleRefs: { include: { reference: true } } },
    orderBy: { code: "asc" },
  });
}

export async function getRuleForUser(role: string, id: string) {
  const r = await prisma.recommendationRule.findUnique({
    where: { id },
    include: { ruleRefs: { include: { reference: true } } },
  });
  if (!r) throw notFound();
  // Admins can open deactivated rules (to review and reactivate them).
  if (
    !isAdmin(role) &&
    (!r.isActive || !APPROVED_RULE_STATUSES.includes(r.verificationStatus as never))
  ) {
    throw notFound();
  }
  return r;
}

export async function createRule(role: string, userId: string, input: RuleInput) {
  assertAdmin(role);
  ruleThresholdValid(input);
  const crop = await ensureDatePalmCropModule();
  return prisma.$transaction(async (tx) => {
    await assertReferencesExist(tx, input.referenceIds);
    const existing = await tx.recommendationRule.findUnique({ where: { code: input.code } });
    if (existing) throw conflict("RULE_CODE_TAKEN", "knowledge.ruleCodeTaken");
    const rule = await tx.recommendationRule.create({
      data: { ...ruleData(input, crop.id), verificationStatus: "UNVERIFIED" },
    });
    for (const referenceId of [...new Set(input.referenceIds)]) {
      await tx.ruleReference.create({ data: { ruleId: rule.id, referenceId } });
    }
    await auditTx(tx, userId, "RULE_CREATE", "RecommendationRule", rule.id);
    return rule;
  });
}

export async function updateRule(role: string, userId: string, id: string, input: RuleInput) {
  assertAdmin(role);
  await getRuleForUser(role, id);
  ruleThresholdValid(input);
  const crop = await ensureDatePalmCropModule();
  return prisma.$transaction(async (tx) => {
    await assertReferencesExist(tx, input.referenceIds);
    const clash = await tx.recommendationRule.findFirst({
      where: { code: input.code, NOT: { id } },
    });
    if (clash) throw conflict("RULE_CODE_TAKEN", "knowledge.ruleCodeTaken");
    const rule = await tx.recommendationRule.update({
      where: { id },
      data: { ...ruleData(input, crop.id), ruleVersion: { increment: 1 } },
    });
    await tx.ruleReference.deleteMany({ where: { ruleId: id } });
    for (const referenceId of [...new Set(input.referenceIds)]) {
      await tx.ruleReference.create({ data: { ruleId: id, referenceId } });
    }
    // Any edit invalidates approval until re-verified.
    if (rule.verificationStatus !== "UNVERIFIED") {
      await tx.recommendationRule.update({
        where: { id }, data: { verificationStatus: "UNVERIFIED" },
      });
    }
    await auditTx(tx, userId, "RULE_UPDATE", "RecommendationRule", id);
    return tx.recommendationRule.findUniqueOrThrow({ where: { id } });
  });
}

export async function setRuleVerification(
  role: string, userId: string, id: string,
  status: (typeof import("@/lib/validation").RULE_STATUSES)[number],
) {
  assertAdmin(role);
  await getRuleForUser(role, id);
  return prisma.$transaction(async (tx) => {
    if (APPROVED_RULE_STATUSES.includes(status as never)) {
      await assertApprovedReferences(tx, id);
    }
    const rule = await tx.recommendationRule.update({
      where: { id }, data: { verificationStatus: status },
    });
    await auditTx(tx, userId, "RULE_VERIFY", "RecommendationRule", id);
    return rule;
  });
}

export async function setRuleActive(role: string, userId: string, id: string, isActive: boolean) {
  assertAdmin(role);
  const rule = await getRuleForUser(role, id).catch(() => null);
  // Admin may reactivate deactivated rules: load without the active filter.
  const target = rule ?? (await prisma.recommendationRule.findUnique({ where: { id } }));
  if (!target) throw notFound();
  if (isActive && !APPROVED_RULE_STATUSES.includes(target.verificationStatus as never)) {
    throw badRequest("RULE_NOT_APPROVED", "knowledge.ruleNotApproved");
  }
  return prisma.$transaction(async (tx) => {
    const updated = await tx.recommendationRule.update({ where: { id }, data: { isActive } });
    await auditTx(tx, userId, isActive ? "RULE_ACTIVATE" : "RULE_DEACTIVATE", "RecommendationRule", id);
    return updated;
  });
}
