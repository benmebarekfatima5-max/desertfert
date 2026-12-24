import { ZodError } from "zod";
import { createSession } from "@/lib/auth";
import { apiError, apiOk } from "@/lib/http";
import { loginSchema } from "@/lib/validation";
import { AuthError, loginUser, publicUser } from "@/services/auth.service";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const input = loginSchema.parse(body);
    const user = await loginUser(input);
    await createSession(user.id);
    return apiOk(publicUser(user));
  } catch (err) {
    if (err instanceof AuthError) return apiError(err.status, err.code, err.messageKey);
    if (err instanceof ZodError) return apiError(400, "VALIDATION_ERROR", "auth.invalidInput");
    return apiError(500, "INTERNAL_ERROR", "errors.generic");
  }
}
