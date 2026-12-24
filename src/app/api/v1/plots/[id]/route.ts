import { requireUser, handleServiceError, parseBody } from "@/lib/api-auth";
import { apiOk } from "@/lib/http";
import { plotSchema } from "@/lib/validation";
import { deletePlot, getOwnedPlot, updatePlot } from "@/services/farm.service";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    return apiOk(await getOwnedPlot(user.id, id));
  } catch (err) {
    return handleServiceError(err);
  }
}

export async function PATCH(req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    const input = await parseBody(req, plotSchema);
    return apiOk(await updatePlot(user.id, id, input));
  } catch (err) {
    return handleServiceError(err);
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    await deletePlot(user.id, id);
    return apiOk({ deleted: true });
  } catch (err) {
    return handleServiceError(err);
  }
}
