import { requireUser, handleServiceError } from "@/lib/api-auth";
import { apiOk } from "@/lib/http";
import { compareSoilAnalyses } from "@/services/lab.service";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    const url = new URL(req.url);
    const result = await compareSoilAnalyses(
      user.id, id,
      url.searchParams.get("a") ?? undefined,
      url.searchParams.get("b") ?? undefined,
    );
    return apiOk(result);
  } catch (err) {
    return handleServiceError(err);
  }
}
