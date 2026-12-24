import { requireUser, handleServiceError, parseBody } from "@/lib/api-auth";
import { apiOk } from "@/lib/http";
import { palmGroupSchema } from "@/lib/validation";
import { deletePalmGroup, updatePalmGroup } from "@/services/farm.service";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    const input = await parseBody(req, palmGroupSchema);
    return apiOk(await updatePalmGroup(user.id, id, input));
  } catch (err) {
    return handleServiceError(err);
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    await deletePalmGroup(user.id, id);
    return apiOk({ deleted: true });
  } catch (err) {
    return handleServiceError(err);
  }
}
