import { requireUser, handleServiceError, parseBody } from "@/lib/api-auth";
import { apiOk } from "@/lib/http";
import { fertilizerSchema } from "@/lib/validation";
import { createFertilizer, listFertilizersForUser } from "@/services/knowledge.service";

export async function GET(req: Request) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const url = new URL(req.url);
    return apiOk(await listFertilizersForUser(user.role, {
      q: url.searchParams.get("q") ?? undefined,
      category: url.searchParams.get("category") ?? undefined,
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
    const input = await parseBody(req, fertilizerSchema);
    return apiOk(await createFertilizer(user.role, user.id, input), 201);
  } catch (err) {
    return handleServiceError(err);
  }
}
