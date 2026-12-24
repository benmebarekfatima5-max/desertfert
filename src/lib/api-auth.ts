import { getCurrentUser } from "./auth";
import { apiError } from "./http";

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) return { user: null, response: apiError(401, "UNAUTHORIZED", "auth.invalidCredentials") };
  return { user, response: null };
}

export function handleServiceError(err: unknown) {
  const e = err as { status?: number; code?: string; messageKey?: string; name?: string };
  if (e && e.name === "ServiceError" && e.status && e.code && e.messageKey) {
    return apiError(e.status, e.code, e.messageKey);
  }
  if (e && e.name === "ZodError") return apiError(400, "VALIDATION_ERROR", "errors.invalidInput");
  console.error("API error:", err);
  return apiError(500, "INTERNAL_ERROR", "errors.generic");
}

export async function parseBody<T>(req: Request, schema: { parse: (v: unknown) => T }): Promise<T> {
  const body = await req.json().catch(() => null);
  return schema.parse(body);
}
