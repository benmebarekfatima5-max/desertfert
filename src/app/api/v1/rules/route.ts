import { requireUser, handleServiceError, parseBody } from "@/lib/api-auth";
import { apiOk } from "@/lib/http";
import { ruleSchema } from "@/lib/validation";
import { createRule, listRulesForUser } from "@/services/knowledge.service";

export async function GET(req: Request) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const url = new URL(req.url);
    return apiOk(await listRulesForUser(user.role, {
      q: url.searchParams.get("q") ?? undefined,
      verificationStatus: url.searchParams.get("verificationStatus") ?? undefined,
      parameter: url.searchParams.get("parameter") ?? undefined,
    }));
  } catch (err) {
    return handleServiceError(err);
  }
}

export async function POST(req: Request) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const input = await parseBody(req, ruleSchema);
    return apiOk(await createRule(user.role, user.id, input), 201);
  } catch (err) {
    return handleServiceError(err);
  }
}
