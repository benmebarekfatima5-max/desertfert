import { requireUser, handleServiceError, parseBody } from "@/lib/api-auth";
import { apiOk } from "@/lib/http";
import { ruleSchema } from "@/lib/validation";
import { getRuleForUser, updateRule } from "@/services/knowledge.service";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    return apiOk(await getRuleForUser(user.role, id));
  } catch (err) {
    return handleServiceError(err);
  }
}

export async function PATCH(req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    const input = await parseBody(req, ruleSchema);
    return apiOk(await updateRule(user.role, user.id, id, input));
  } catch (err) {
    return handleServiceError(err);
  }
}
