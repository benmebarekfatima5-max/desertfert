import { ZodError } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { apiError, apiOk } from "@/lib/http";
import { updateProfileSchema } from "@/lib/validation";
import { publicUser } from "@/services/auth.service";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return apiError(401, "UNAUTHORIZED", "auth.invalidCredentials");
  return apiOk(publicUser(user));
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError(401, "UNAUTHORIZED", "auth.invalidCredentials");
  try {
    const body = await req.json().catch(() => null);
    const input = updateProfileSchema.parse(body);
    const updated = await prisma.user.update({ where: { id: user.id }, data: input });
    await prisma.auditLog.create({
      data: { userId: user.id, action: "PROFILE_UPDATE", entityType: "User", entityId: user.id },
    });
    return apiOk(publicUser(updated));
  } catch (err) {
    if (err instanceof ZodError) return apiError(400, "VALIDATION_ERROR", "auth.invalidInput");
    return apiError(500, "INTERNAL_ERROR", "errors.generic");
  }
}
