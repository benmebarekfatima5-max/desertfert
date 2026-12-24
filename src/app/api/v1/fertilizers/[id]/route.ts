import { requireUser, handleServiceError, parseBody } from "@/lib/api-auth";
import { apiOk } from "@/lib/http";
import { fertilizerSchema } from "@/lib/validation";
import { getFertilizerForUser, updateFertilizer } from "@/services/knowledge.service";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    return apiOk(await getFertilizerForUser(user.role, id));
  } catch (err) {
    return handleServiceError(err);
  }
}

export async function PATCH(req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    const input = await parseBody(req, fertilizerSchema);
    return apiOk(await updateFertilizer(user.role, user.id, id, input));
  } catch (err) {
    return handleServiceError(err);
  }
}
