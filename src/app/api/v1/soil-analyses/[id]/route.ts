import { requireUser, handleServiceError } from "@/lib/api-auth";
import { apiOk } from "@/lib/http";
import { getSoilAnalysis } from "@/services/lab.service";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    return apiOk(await getSoilAnalysis(user.id, id));
  } catch (err) {
    return handleServiceError(err);
  }
}
