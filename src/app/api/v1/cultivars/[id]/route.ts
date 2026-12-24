import { z } from "zod";
import { requireUser, handleServiceError, parseBody } from "@/lib/api-auth";
import { apiOk } from "@/lib/http";
import { cultivarSchema } from "@/lib/validation";
import { getCultivar, setCultivarVerification, updateCultivar } from "@/services/farm.service";

type Ctx = { params: Promise<{ id: string }> };
const verifySchema = z.object({
  verificationStatus: z.enum(["VERIFIED", "REJECTED", "UNVERIFIED"]),
});

export async function GET(_req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    return apiOk(await getCultivar(id));
  } catch (err) {
    return handleServiceError(err);
  }
}

export async function PATCH(req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    const input = await parseBody(req, cultivarSchema);
    return apiOk(await updateCultivar(user.role, user.id, id, input));
  } catch (err) {
    return handleServiceError(err);
  }
}

export async function POST(req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    const { verificationStatus } = await parseBody(req, verifySchema);
    return apiOk(await setCultivarVerification(user.role, user.id, id, verificationStatus));
  } catch (err) {
    return handleServiceError(err);
  }
}
