import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import type { LoginInput, RegisterInput } from "@/lib/validation";

export class AuthError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly messageKey: string,
  ) {
    super(messageKey);
    this.name = "AuthError";
  }
}

export function publicUser(user: {
  id: string;
  name: string;
  email: string;
  role: string;
  preferredLocale: string;
  phone: string | null;
  farmName: string | null;
  location: string | null;
  farmSizeHa: number | null;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    preferredLocale: user.preferredLocale,
    phone: user.phone,
    farmName: user.farmName,
    location: user.location,
    farmSizeHa: user.farmSizeHa,
  };
}

export async function registerUser(input: RegisterInput) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw new AuthError(409, "EMAIL_TAKEN", "auth.emailTaken");
  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash,
      preferredLocale: input.preferredLocale,
      phone: input.phone || null,
      farmName: input.farmName || null,
      location: input.location || null,
      farmSizeHa: input.farmSizeHa ?? null,
    },
  });
  await prisma.auditLog.create({
    data: { userId: user.id, action: "REGISTER", entityType: "User", entityId: user.id },
  });
  return user;
}

export async function loginUser(input: LoginInput) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  // Generic failure: never reveal whether the email exists.
  if (!user || !user.isActive) {
    throw new AuthError(401, "INVALID_CREDENTIALS", "auth.invalidCredentials");
  }
  const ok = await bcrypt.compare(input.password, user.passwordHash);
  if (!ok) throw new AuthError(401, "INVALID_CREDENTIALS", "auth.invalidCredentials");
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  return user;
}
