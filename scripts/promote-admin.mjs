// Local operator tool: promote/demote a registered user to/from ADMIN.
//
// Usage (from the project root, in your own terminal):
//   node scripts/promote-admin.mjs user@example.com
//   node scripts/promote-admin.mjs user@example.com revoke
//
// Safety notes:
// - Run only on a machine where you control the local database (.env).
// - The user must already exist (register via the web UI first with their
//   own password — never share or invent credentials here).
// - Writes an AuditLog row. There is intentionally no in-app promotion UI.

import { readFileSync } from "node:fs";

// Load DATABASE_URL from .env (Next.js loads .env.local too; Prisma CLI
// convention in this project is .env for the database URL).
try {
  const envText = readFileSync(new URL("../.env", import.meta.url), "utf8");
  for (const line of envText.split(/\r?\n/)) {
    const m = line.match(/^\s*DATABASE_URL\s*=\s*"?([^"\r\n]+)"?\s*$/);
    if (m) process.env.DATABASE_URL = m[1].trim();
  }
} catch {
  // Fall through: Prisma will error clearly if DATABASE_URL is missing.
}

const email = process.argv[2]?.trim().toLowerCase();
const revoke = process.argv[3] === "revoke";
if (!email) {
  console.error("Usage: node scripts/promote-admin.mjs <registered-email> [revoke]");
  process.exit(2);
}

const { PrismaClient } = await import("@prisma/client");
const prisma = new PrismaClient();
try {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    console.error(`No registered user with email ${email}. Register in the app first.`);
    process.exit(1);
  }
  const role = revoke ? "FARMER" : "ADMIN";
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { role } });
    await tx.auditLog.create({
      data: {
        userId: user.id,
        action: revoke ? "ADMIN_REVOKE" : "ADMIN_PROMOTE",
        entityType: "User",
        entityId: user.id,
        metadataJson: JSON.stringify({ via: "scripts/promote-admin.mjs" }),
      },
    });
  });
  console.log(`${email} is now ${role}.`);
} finally {
  await prisma.$disconnect();
}
