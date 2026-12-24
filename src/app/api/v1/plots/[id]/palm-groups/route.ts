import { requireUser, handleServiceError, parseBody } from "@/lib/api-auth";
import { apiOk } from "@/lib/http";
import { palmGroupSchema } from "@/lib/validation";
import { createPalmGroup, listPalmGroups } from "@/services/farm.service";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    return apiOk(await listPalmGroups(user.id, id));
  } catch (err) {
    return handleServiceError(err);
  }
}

export async function POST(req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    const input = await parseBody(req, palmGroupSchema);
    return apiOk(await createPalmGroup(user.id, id, input), 201);
  } catch (err) {
    return handleServiceError(err);
  }
}
