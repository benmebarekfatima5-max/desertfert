import { requireUser, handleServiceError, parseBody } from "@/lib/api-auth";
import { apiOk } from "@/lib/http";
import { waterAnalysisSchema } from "@/lib/validation";
import { correctWaterAnalysis } from "@/services/lab.service";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    const input = await parseBody(req, waterAnalysisSchema);
    return apiOk(await correctWaterAnalysis(user.id, id, input), 201);
  } catch (err) {
    return handleServiceError(err);
  }
}
