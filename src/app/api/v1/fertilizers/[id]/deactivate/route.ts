import { z } from "zod";
import { requireUser, handleServiceError, parseBody } from "@/lib/api-auth";
import { apiOk } from "@/lib/http";
import { setFertilizerActive } from "@/services/knowledge.service";

type Ctx = { params: Promise<{ id: string }> };
const schema = z.object({ isActive: z.boolean() });

export async function POST(req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    const { isActive } = await parseBody(req, schema);
    return apiOk(await setFertilizerActive(user.role, user.id, id, isActive));
  } catch (err) {
    return handleServiceError(err);
  }
}
