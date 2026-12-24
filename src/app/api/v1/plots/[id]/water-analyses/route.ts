import { requireUser, handleServiceError, parseBody } from "@/lib/api-auth";
import { apiOk } from "@/lib/http";
import { waterAnalysisSchema } from "@/lib/validation";
import { createWaterAnalysis, listWaterAnalyses } from "@/services/lab.service";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    return apiOk(await listWaterAnalyses(user.id, id));
  } catch (err) {
    return handleServiceError(err);
  }
}

export async function POST(req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    const input = await parseBody(req, waterAnalysisSchema);
    return apiOk(await createWaterAnalysis(user.id, id, input), 201);
  } catch (err) {
    return handleServiceError(err);
  }
}
