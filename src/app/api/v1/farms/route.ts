import { requireUser, handleServiceError, parseBody } from "@/lib/api-auth";
import { apiOk } from "@/lib/http";
import { farmSchema } from "@/lib/validation";
import { createFarm, listFarms } from "@/services/farm.service";

export async function GET() {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    return apiOk(await listFarms(user.id));
  } catch (err) {
    return handleServiceError(err);
  }
}

export async function POST(req: Request) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const input = await parseBody(req, farmSchema);
    return apiOk(await createFarm(user.id, input), 201);
  } catch (err) {
    return handleServiceError(err);
  }
}
