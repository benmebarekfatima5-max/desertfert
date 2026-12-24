-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'FARMER',
    "preferredLocale" TEXT NOT NULL DEFAULT 'ar',
    "phone" TEXT,
    "farmName" TEXT,
    "location" TEXT,
    "farmSizeHa" REAL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastLoginAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Farm" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "location" TEXT,
    "geoLat" REAL,
    "geoLong" REAL,
    "sizeHa" REAL,
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Farm_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CropModule" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Cultivar" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "cropModuleId" TEXT NOT NULL,
    "nameAr" TEXT,
    "nameEn" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Cultivar_cropModuleId_fkey" FOREIGN KEY ("cropModuleId") REFERENCES "CropModule" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Plot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "farmId" TEXT NOT NULL,
    "cropModuleId" TEXT NOT NULL,
    "cultivarId" TEXT,
    "name" TEXT NOT NULL,
    "areaHa" REAL,
    "palmCount" INTEGER,
    "plantingDensityPerHa" REAL,
    "plantingDensityStatus" TEXT NOT NULL DEFAULT 'MISSING',
    "irrigationMethod" TEXT NOT NULL DEFAULT 'UNKNOWN',
    "irrigationFrequencyPerWeek" REAL,
    "soilTextureClass" TEXT,
    "productionStatus" TEXT NOT NULL DEFAULT 'UNKNOWN',
    "location" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Plot_farmId_fkey" FOREIGN KEY ("farmId") REFERENCES "Farm" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Plot_cropModuleId_fkey" FOREIGN KEY ("cropModuleId") REFERENCES "CropModule" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Plot_cultivarId_fkey" FOREIGN KEY ("cultivarId") REFERENCES "Cultivar" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PalmGroup" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "plotId" TEXT NOT NULL,
    "cultivarId" TEXT,
    "label" TEXT NOT NULL,
    "count" INTEGER,
    "ageYears" REAL,
    "ageStatus" TEXT NOT NULL DEFAULT 'MISSING',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "PalmGroup_plotId_fkey" FOREIGN KEY ("plotId") REFERENCES "Plot" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PalmGroup_cultivarId_fkey" FOREIGN KEY ("cultivarId") REFERENCES "Cultivar" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DatePalm" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "plotId" TEXT NOT NULL,
    "groupId" TEXT,
    "cultivarId" TEXT,
    "label" TEXT NOT NULL,
    "ageYears" REAL,
    "ageStatus" TEXT NOT NULL DEFAULT 'MISSING',
    "healthNotes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DatePalm_plotId_fkey" FOREIGN KEY ("plotId") REFERENCES "Plot" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DatePalm_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "PalmGroup" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "DatePalm_cultivarId_fkey" FOREIGN KEY ("cultivarId") REFERENCES "Cultivar" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SoilAnalysis" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "plotId" TEXT NOT NULL,
    "sampledAt" DATETIME NOT NULL,
    "labName" TEXT,
    "reportRef" TEXT,
    "supersedesId" TEXT,
    "ecE" REAL,
    "ecEStatus" TEXT NOT NULL DEFAULT 'MISSING',
    "ph" REAL,
    "phStatus" TEXT NOT NULL DEFAULT 'MISSING',
    "organicMatterPct" REAL,
    "organicMatterStatus" TEXT NOT NULL DEFAULT 'MISSING',
    "availableN" REAL,
    "availableNStatus" TEXT NOT NULL DEFAULT 'MISSING',
    "availableNUnit" TEXT,
    "availableP" REAL,
    "availablePStatus" TEXT NOT NULL DEFAULT 'MISSING',
    "availablePUnit" TEXT,
    "availableK" REAL,
    "availableKStatus" TEXT NOT NULL DEFAULT 'MISSING',
    "availableKUnit" TEXT,
    "calcium" REAL,
    "calciumStatus" TEXT NOT NULL DEFAULT 'MISSING',
    "calciumUnit" TEXT,
    "magnesium" REAL,
    "magnesiumStatus" TEXT NOT NULL DEFAULT 'MISSING',
    "magnesiumUnit" TEXT,
    "sodium" REAL,
    "sodiumStatus" TEXT NOT NULL DEFAULT 'MISSING',
    "sodiumUnit" TEXT,
    "chloride" REAL,
    "chlorideStatus" TEXT NOT NULL DEFAULT 'MISSING',
    "chlorideUnit" TEXT,
    "sar" REAL,
    "sarStatus" TEXT NOT NULL DEFAULT 'MISSING',
    "sarSource" TEXT,
    "samplingDepthCm" REAL,
    "samplingDepthStatus" TEXT NOT NULL DEFAULT 'MISSING',
    "textureNote" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SoilAnalysis_plotId_fkey" FOREIGN KEY ("plotId") REFERENCES "Plot" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SoilAnalysis_supersedesId_fkey" FOREIGN KEY ("supersedesId") REFERENCES "SoilAnalysis" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WaterAnalysis" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "plotId" TEXT NOT NULL,
    "sampledAt" DATETIME NOT NULL,
    "labName" TEXT,
    "reportRef" TEXT,
    "supersedesId" TEXT,
    "ecW" REAL,
    "ecWStatus" TEXT NOT NULL DEFAULT 'MISSING',
    "ph" REAL,
    "phStatus" TEXT NOT NULL DEFAULT 'MISSING',
    "sodium" REAL,
    "sodiumStatus" TEXT NOT NULL DEFAULT 'MISSING',
    "sodiumUnit" TEXT,
    "calcium" REAL,
    "calciumStatus" TEXT NOT NULL DEFAULT 'MISSING',
    "calciumUnit" TEXT,
    "magnesium" REAL,
    "magnesiumStatus" TEXT NOT NULL DEFAULT 'MISSING',
    "magnesiumUnit" TEXT,
    "chloride" REAL,
    "chlorideStatus" TEXT NOT NULL DEFAULT 'MISSING',
    "chlorideUnit" TEXT,
    "bicarbonate" REAL,
    "bicarbonateStatus" TEXT NOT NULL DEFAULT 'MISSING',
    "bicarbonateUnit" TEXT,
    "sar" REAL,
    "sarStatus" TEXT NOT NULL DEFAULT 'MISSING',
    "sarSource" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WaterAnalysis_plotId_fkey" FOREIGN KEY ("plotId") REFERENCES "Plot" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "WaterAnalysis_supersedesId_fkey" FOREIGN KEY ("supersedesId") REFERENCES "WaterAnalysis" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LabAttachment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "soilAnalysisId" TEXT,
    "waterAnalysisId" TEXT,
    "uploadedById" TEXT,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "storagePath" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LabAttachment_soilAnalysisId_fkey" FOREIGN KEY ("soilAnalysisId") REFERENCES "SoilAnalysis" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "LabAttachment_waterAnalysisId_fkey" FOREIGN KEY ("waterAnalysisId") REFERENCES "WaterAnalysis" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "LabAttachment_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Fertilizer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "commercialName" TEXT NOT NULL,
    "manufacturer" TEXT,
    "category" TEXT NOT NULL DEFAULT 'OTHER',
    "nPct" REAL,
    "p2o5Pct" REAL,
    "k2oPct" REAL,
    "caPct" REAL,
    "mgPct" REAL,
    "sPct" REAL,
    "micronutrientsNote" TEXT,
    "compositionNote" TEXT,
    "solubility" TEXT,
    "applicationMethod" TEXT,
    "sourceDocument" TEXT,
    "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED',
    "verifiedById" TEXT,
    "verifiedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Fertilizer_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ScientificReference" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "citationText" TEXT NOT NULL,
    "authors" TEXT,
    "year" INTEGER,
    "publisherOrJournal" TEXT,
    "doiOrUrl" TEXT,
    "sourceType" TEXT NOT NULL DEFAULT 'INSTITUTION',
    "language" TEXT,
    "applicabilityNote" TEXT,
    "limitationsNote" TEXT,
    "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "NutrientRequirement" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "cropModuleId" TEXT NOT NULL,
    "cultivarId" TEXT,
    "growthStage" TEXT NOT NULL,
    "nutrient" TEXT NOT NULL,
    "minValue" REAL,
    "maxValue" REAL,
    "unit" TEXT NOT NULL,
    "basis" TEXT NOT NULL,
    "expectedYieldContext" TEXT,
    "referenceId" TEXT,
    "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED',
    "applicabilityNote" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "NutrientRequirement_cropModuleId_fkey" FOREIGN KEY ("cropModuleId") REFERENCES "CropModule" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "NutrientRequirement_referenceId_fkey" FOREIGN KEY ("referenceId") REFERENCES "ScientificReference" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RecommendationRule" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "cropModuleId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "titleAr" TEXT,
    "titleEn" TEXT,
    "parameter" TEXT NOT NULL,
    "operator" TEXT NOT NULL,
    "thresholdMin" REAL,
    "thresholdMax" REAL,
    "unit" TEXT NOT NULL,
    "conditionJson" TEXT,
    "actionType" TEXT NOT NULL,
    "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED',
    "ruleVersion" INTEGER NOT NULL DEFAULT 1,
    "validFrom" DATETIME,
    "validTo" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "RecommendationRule_cropModuleId_fkey" FOREIGN KEY ("cropModuleId") REFERENCES "CropModule" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RuleReference" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ruleId" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "relevanceNote" TEXT,
    CONSTRAINT "RuleReference_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "RecommendationRule" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "RuleReference_referenceId_fkey" FOREIGN KEY ("referenceId") REFERENCES "ScientificReference" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "FertilizationPlan" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "plotId" TEXT NOT NULL,
    "cropModuleId" TEXT NOT NULL,
    "generatedById" TEXT,
    "soilAnalysisId" TEXT,
    "waterAnalysisId" TEXT,
    "supersedesPlanId" TEXT,
    "generatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "engineVersion" TEXT NOT NULL,
    "ruleSetVersion" TEXT NOT NULL,
    "inputSnapshotJson" TEXT NOT NULL,
    "completenessLevel" TEXT NOT NULL DEFAULT 'LOW',
    "confidenceLevel" TEXT NOT NULL DEFAULT 'LOW',
    "requiresProfessionalValidation" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "FertilizationPlan_plotId_fkey" FOREIGN KEY ("plotId") REFERENCES "Plot" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "FertilizationPlan_cropModuleId_fkey" FOREIGN KEY ("cropModuleId") REFERENCES "CropModule" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "FertilizationPlan_generatedById_fkey" FOREIGN KEY ("generatedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "FertilizationPlan_soilAnalysisId_fkey" FOREIGN KEY ("soilAnalysisId") REFERENCES "SoilAnalysis" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "FertilizationPlan_waterAnalysisId_fkey" FOREIGN KEY ("waterAnalysisId") REFERENCES "WaterAnalysis" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "FertilizationPlan_supersedesPlanId_fkey" FOREIGN KEY ("supersedesPlanId") REFERENCES "FertilizationPlan" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PlanRecommendation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "planId" TEXT NOT NULL,
    "nutrient" TEXT,
    "nutrientForm" TEXT,
    "fertilizerId" TEXT,
    "quantity" REAL,
    "quantityUnit" TEXT,
    "applicationMethod" TEXT,
    "timingNote" TEXT,
    "frequencyNote" TEXT,
    "ruleId" TEXT,
    "explanationAr" TEXT,
    "explanationEn" TEXT,
    "confidenceLevel" TEXT NOT NULL DEFAULT 'LOW',
    "warningsJson" TEXT,
    "missingInfoJson" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PlanRecommendation_planId_fkey" FOREIGN KEY ("planId") REFERENCES "FertilizationPlan" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PlanRecommendation_fertilizerId_fkey" FOREIGN KEY ("fertilizerId") REFERENCES "Fertilizer" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "PlanRecommendation_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "RecommendationRule" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "FertilizationOperation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "planId" TEXT NOT NULL,
    "recommendationId" TEXT,
    "fertilizerId" TEXT,
    "executedAt" DATETIME NOT NULL,
    "quantityApplied" REAL,
    "quantityUnit" TEXT,
    "method" TEXT,
    "operatorNote" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FertilizationOperation_planId_fkey" FOREIGN KEY ("planId") REFERENCES "FertilizationPlan" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "FertilizationOperation_recommendationId_fkey" FOREIGN KEY ("recommendationId") REFERENCES "PlanRecommendation" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "FertilizationOperation_fertilizerId_fkey" FOREIGN KEY ("fertilizerId") REFERENCES "Fertilizer" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "metadataJson" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "Farm_ownerId_idx" ON "Farm"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "CropModule_code_key" ON "CropModule"("code");

-- CreateIndex
CREATE INDEX "Cultivar_cropModuleId_idx" ON "Cultivar"("cropModuleId");

-- CreateIndex
CREATE INDEX "Plot_farmId_idx" ON "Plot"("farmId");

-- CreateIndex
CREATE INDEX "PalmGroup_plotId_idx" ON "PalmGroup"("plotId");

-- CreateIndex
CREATE INDEX "DatePalm_plotId_idx" ON "DatePalm"("plotId");

-- CreateIndex
CREATE INDEX "DatePalm_groupId_idx" ON "DatePalm"("groupId");

-- CreateIndex
CREATE INDEX "SoilAnalysis_plotId_sampledAt_idx" ON "SoilAnalysis"("plotId", "sampledAt");

-- CreateIndex
CREATE INDEX "WaterAnalysis_plotId_sampledAt_idx" ON "WaterAnalysis"("plotId", "sampledAt");

-- CreateIndex
CREATE INDEX "LabAttachment_soilAnalysisId_idx" ON "LabAttachment"("soilAnalysisId");

-- CreateIndex
CREATE INDEX "LabAttachment_waterAnalysisId_idx" ON "LabAttachment"("waterAnalysisId");

-- CreateIndex
CREATE INDEX "Fertilizer_verificationStatus_idx" ON "Fertilizer"("verificationStatus");

-- CreateIndex
CREATE INDEX "NutrientRequirement_cropModuleId_growthStage_nutrient_idx" ON "NutrientRequirement"("cropModuleId", "growthStage", "nutrient");

-- CreateIndex
CREATE UNIQUE INDEX "RecommendationRule_code_key" ON "RecommendationRule"("code");

-- CreateIndex
CREATE INDEX "RecommendationRule_cropModuleId_idx" ON "RecommendationRule"("cropModuleId");

-- CreateIndex
CREATE UNIQUE INDEX "RuleReference_ruleId_referenceId_key" ON "RuleReference"("ruleId", "referenceId");

-- CreateIndex
CREATE INDEX "FertilizationPlan_plotId_generatedAt_idx" ON "FertilizationPlan"("plotId", "generatedAt");

-- CreateIndex
CREATE INDEX "PlanRecommendation_planId_idx" ON "PlanRecommendation"("planId");

-- CreateIndex
CREATE INDEX "FertilizationOperation_planId_executedAt_idx" ON "FertilizationOperation"("planId", "executedAt");

-- CreateIndex
CREATE INDEX "AuditLog_entityType_entityId_idx" ON "AuditLog"("entityType", "entityId");
