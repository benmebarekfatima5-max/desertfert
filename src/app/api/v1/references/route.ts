import { requireUser, handleServiceError, parseBody } from "@/lib/api-auth";
import { apiOk } from "@/lib/http";
import { referenceSchema } from "@/lib/validation";
import { createReference, listReferencesForUser } from "@/services/knowledge.service";

export async function GET(req: Request) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const url = new URL(req.url);
    return apiOk(await listReferencesForUser(user.role, {
      q: url.searchParams.get("q") ?? undefined,
      sourceType: url.searchParams.get("sourceType") ?? undefined,
      verificationStatus: url.searchParams.get("verificationStatus") ?? undefined,
    }));
  } catch (err) {
    return handleServiceError(err);
  }
}

export async function POST(req: Request) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const input = await parseBody(req, referenceSchema);
    return apiOk(await createReference(user.role, user.id, input), 201);
  } catch (err) {
    return handleServiceError(err);
  }
}
