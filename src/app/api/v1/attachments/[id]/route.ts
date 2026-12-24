import { requireUser, handleServiceError } from "@/lib/api-auth";
import { apiOk } from "@/lib/http";
import { deleteAttachment, readAttachment } from "@/services/lab.service";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    const { attachment, buffer } = await readAttachment(user.id, id);
    const safeName = attachment.fileName.replace(/["\r\n]/g, "_");
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": attachment.mimeType,
        "Content-Length": String(buffer.length),
        "Content-Disposition": `attachment; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(attachment.fileName)}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    return handleServiceError(err);
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const { user, response } = await requireUser();
  if (!user) return response;
  try {
    const { id } = await ctx.params;
    await deleteAttachment(user.id, id);
    return apiOk({ deleted: true });
  } catch (err) {
    return handleServiceError(err);
  }
}
