-- AlterTable
ALTER TABLE "Farm" ADD COLUMN "commune" TEXT;
ALTER TABLE "Farm" ADD COLUMN "description" TEXT;
ALTER TABLE "Farm" ADD COLUMN "wilaya" TEXT;

-- AlterTable
ALTER TABLE "PalmGroup" ADD COLUMN "plantingDate" DATETIME;

-- AlterTable
ALTER TABLE "Plot" ADD COLUMN "notes" TEXT;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Cultivar" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "cropModuleId" TEXT NOT NULL,
    "scientificName" TEXT NOT NULL DEFAULT 'Phoenix dactylifera L.',
    "nameAr" TEXT,
    "nameEn" TEXT,
    "localNames" TEXT,
    "description" TEXT,
    "origin" TEXT,
    "sourceNote" TEXT,
    "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED',
    "verifiedById" TEXT,
    "verifiedAt" DATETIME,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Cultivar_cropModuleId_fkey" FOREIGN KEY ("cropModuleId") REFERENCES "CropModule" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Cultivar_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Cultivar" ("createdAt", "cropModuleId", "id", "nameAr", "nameEn", "notes", "updatedAt") SELECT "createdAt", "cropModuleId", "id", "nameAr", "nameEn", "notes", "updatedAt" FROM "Cultivar";
DROP TABLE "Cultivar";
ALTER TABLE "new_Cultivar" RENAME TO "Cultivar";
CREATE INDEX "Cultivar_cropModuleId_idx" ON "Cultivar"("cropModuleId");
CREATE TABLE "new_DatePalm" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "plotId" TEXT NOT NULL,
    "groupId" TEXT,
    "cultivarId" TEXT,
    "label" TEXT NOT NULL,
    "ageYears" REAL,
    "ageStatus" TEXT NOT NULL DEFAULT 'MISSING',
    "plantingDate" DATETIME,
    "healthStatus" TEXT NOT NULL DEFAULT 'UNKNOWN',
    "productionStatus" TEXT NOT NULL DEFAULT 'UNKNOWN',
    "healthNotes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DatePalm_plotId_fkey" FOREIGN KEY ("plotId") REFERENCES "Plot" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DatePalm_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "PalmGroup" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "DatePalm_cultivarId_fkey" FOREIGN KEY ("cultivarId") REFERENCES "Cultivar" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_DatePalm" ("ageStatus", "ageYears", "createdAt", "cultivarId", "groupId", "healthNotes", "id", "label", "plotId", "updatedAt") SELECT "ageStatus", "ageYears", "createdAt", "cultivarId", "groupId", "healthNotes", "id", "label", "plotId", "updatedAt" FROM "DatePalm";
DROP TABLE "DatePalm";
ALTER TABLE "new_DatePalm" RENAME TO "DatePalm";
CREATE INDEX "DatePalm_plotId_idx" ON "DatePalm"("plotId");
CREATE INDEX "DatePalm_groupId_idx" ON "DatePalm"("groupId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
