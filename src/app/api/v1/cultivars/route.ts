import { requireUser, handleServiceError, parseBody } from "@/lib/api-auth";
import { apiOk } from "@/lib/http";
import { cultivarSchema } from "@/lib/validation";
import { createCultivar, listCultivars } from "@/services/farm.service";

export async function GET() {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    return apiOk(await listCultivars());
  } catch (err) {
    return handleServiceError(err);
  }
}

export async function POST(req: Request) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const input = await parseBody(req, cultivarSchema);
    return apiOk(await createCultivar(user.role, user.id, input), 201);
  } catch (err) {
    return handleServiceError(err);
  }
}
