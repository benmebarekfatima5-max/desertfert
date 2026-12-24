import { z } from "zod";
import { requireUser, handleServiceError, parseBody } from "@/lib/api-auth";
import { apiOk } from "@/lib/http";
import { setFertilizerVerification } from "@/services/knowledge.service";

type Ctx = { params: Promise<{ id: string }> };
const schema = z.object({ verificationStatus: z.enum(["VERIFIED", "REJECTED", "UNVERIFIED"]) });

export async function POST(req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    const { verificationStatus } = await parseBody(req, schema);
    return apiOk(await setFertilizerVerification(user.role, user.id, id, verificationStatus));
  } catch (err) {
    return handleServiceError(err);
  }
}
