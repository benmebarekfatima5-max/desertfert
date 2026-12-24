import { z } from "zod";
import { requireUser, handleServiceError, parseBody } from "@/lib/api-auth";
import { apiOk } from "@/lib/http";
import { RULE_STATUSES } from "@/lib/validation";
import { setRuleVerification } from "@/services/knowledge.service";

type Ctx = { params: Promise<{ id: string }> };
const schema = z.object({ verificationStatus: z.enum(RULE_STATUSES) });

export async function POST(req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    const { verificationStatus } = await parseBody(req, schema);
    return apiOk(await setRuleVerification(user.role, user.id, id, verificationStatus));
  } catch (err) {
    return handleServiceError(err);
  }
}
