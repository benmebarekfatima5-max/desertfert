-- AlterTable
ALTER TABLE "SoilAnalysis" ADD COLUMN "phMethod" TEXT;

-- AlterTable
ALTER TABLE "WaterAnalysis" ADD COLUMN "ecWUnit" TEXT;
ALTER TABLE "WaterAnalysis" ADD COLUMN "phMethod" TEXT;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Fertilizer" (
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
    "nutrientForms" TEXT,
    "compositionNote" TEXT,
    "formulation" TEXT,
    "physicalForm" TEXT NOT NULL DEFAULT 'UNKNOWN',
    "percentageBasis" TEXT NOT NULL DEFAULT 'UNKNOWN',
    "nGPerL" REAL,
    "p2o5GPerL" REAL,
    "k2oGPerL" REAL,
    "densityValue" REAL,
    "densityUnit" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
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
INSERT INTO "new_Fertilizer" ("applicationMethod", "caPct", "category", "commercialName", "compositionNote", "createdAt", "id", "k2oPct", "manufacturer", "mgPct", "micronutrientsNote", "nPct", "p2o5Pct", "sPct", "solubility", "sourceDocument", "updatedAt", "verificationStatus", "verifiedAt", "verifiedById") SELECT "applicationMethod", "caPct", "category", "commercialName", "compositionNote", "createdAt", "id", "k2oPct", "manufacturer", "mgPct", "micronutrientsNote", "nPct", "p2o5Pct", "sPct", "solubility", "sourceDocument", "updatedAt", "verificationStatus", "verifiedAt", "verifiedById" FROM "Fertilizer";
DROP TABLE "Fertilizer";
ALTER TABLE "new_Fertilizer" RENAME TO "Fertilizer";
CREATE INDEX "Fertilizer_verificationStatus_idx" ON "Fertilizer"("verificationStatus");
CREATE TABLE "new_RecommendationRule" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "cropModuleId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "titleAr" TEXT,
    "titleEn" TEXT,
    "description" TEXT,
    "nutrient" TEXT,
    "growthStage" TEXT,
    "conditionsNote" TEXT,
    "limitationsNote" TEXT,
    "inputVariablesJson" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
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
INSERT INTO "new_RecommendationRule" ("actionType", "code", "conditionJson", "createdAt", "cropModuleId", "id", "operator", "parameter", "ruleVersion", "thresholdMax", "thresholdMin", "titleAr", "titleEn", "unit", "updatedAt", "validFrom", "validTo", "verificationStatus") SELECT "actionType", "code", "conditionJson", "createdAt", "cropModuleId", "id", "operator", "parameter", "ruleVersion", "thresholdMax", "thresholdMin", "titleAr", "titleEn", "unit", "updatedAt", "validFrom", "validTo", "verificationStatus" FROM "RecommendationRule";
DROP TABLE "RecommendationRule";
ALTER TABLE "new_RecommendationRule" RENAME TO "RecommendationRule";
CREATE UNIQUE INDEX "RecommendationRule_code_key" ON "RecommendationRule"("code");
CREATE INDEX "RecommendationRule_cropModuleId_idx" ON "RecommendationRule"("cropModuleId");
CREATE TABLE "new_ScientificReference" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT,
    "citationText" TEXT NOT NULL,
    "authors" TEXT,
    "year" INTEGER,
    "publisherOrJournal" TEXT,
    "doiOrUrl" TEXT,
    "sourceType" TEXT NOT NULL DEFAULT 'INSTITUTION',
    "language" TEXT,
    "cropRelevance" TEXT,
    "geoRelevance" TEXT,
    "topics" TEXT,
    "applicabilityNote" TEXT,
    "limitationsNote" TEXT,
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_ScientificReference" ("applicabilityNote", "authors", "citationText", "createdAt", "doiOrUrl", "id", "language", "limitationsNote", "publisherOrJournal", "sourceType", "updatedAt", "verificationStatus", "year") SELECT "applicabilityNote", "authors", "citationText", "createdAt", "doiOrUrl", "id", "language", "limitationsNote", "publisherOrJournal", "sourceType", "updatedAt", "verificationStatus", "year" FROM "ScientificReference";
DROP TABLE "ScientificReference";
ALTER TABLE "new_ScientificReference" RENAME TO "ScientificReference";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
