import { requireUser, handleServiceError } from "@/lib/api-auth";
import { apiOk } from "@/lib/http";
import { attachLabFile, MAX_ATTACHMENT_BYTES } from "@/services/lab.service";
import { badRequest, ServiceError } from "@/services/farm.service";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    const form = await req.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) throw badRequest("FILE_REQUIRED", "labs.fileRequired");
    if (file.size > MAX_ATTACHMENT_BYTES) throw new ServiceError(413, "FILE_TOO_LARGE", "labs.fileTooLarge");
    const buffer = Buffer.from(await file.arrayBuffer());
    const att = await attachLabFile(user.id, "water", id, { name: file.name, buffer });
    return apiOk({ id: att.id, fileName: att.fileName, mimeType: att.mimeType, sizeBytes: att.sizeBytes }, 201);
  } catch (err) {
    return handleServiceError(err);
  }
}
