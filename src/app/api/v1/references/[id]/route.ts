import { requireUser, handleServiceError, parseBody } from "@/lib/api-auth";
import { apiOk } from "@/lib/http";
import { referenceSchema } from "@/lib/validation";
import { getReferenceForUser, updateReference } from "@/services/knowledge.service";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    return apiOk(await getReferenceForUser(user.role, id));
  } catch (err) {
    return handleServiceError(err);
  }
}

export async function PATCH(req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    const input = await parseBody(req, referenceSchema);
    return apiOk(await updateReference(user.role, user.id, id, input));
  } catch (err) {
    return handleServiceError(err);
  }
}
