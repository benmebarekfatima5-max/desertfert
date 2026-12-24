import { requireUser, handleServiceError, parseBody } from "@/lib/api-auth";
import { apiOk } from "@/lib/http";
import { soilAnalysisSchema } from "@/lib/validation";
import { correctSoilAnalysis } from "@/services/lab.service";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    const input = await parseBody(req, soilAnalysisSchema);
    return apiOk(await correctSoilAnalysis(user.id, id, input), 201);
  } catch (err) {
    return handleServiceError(err);
  }
}
