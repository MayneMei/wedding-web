import { albumOwner, albumPicture, albumUploader, deleteAlbumPhoto, response } from "@/lib/wedding-server";
import { readToken } from "@/lib/wedding-shared";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };
const validId = (id: string) => /^[0-9a-f-]{36}$/.test(id);

// One album photo: ?size=thumb for the grid, the full size otherwise. A photo never changes, so it can be cached.
export async function GET(request: Request, { params }: Context) {
  const { id } = await params;
  if (!validId(id)) return response({ error: "missing" }, 404);
  const photo = await albumPicture(id, new URL(request.url).searchParams.get("size") === "thumb" ? "thumb" : "full");
  if (!photo) return response({ error: "missing" }, 404);
  return new Response(new Uint8Array(photo.picture), {
    headers: { "Content-Type": photo.contentType, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
}

// A guest removes a photo they added (?token=); the signed-in couple can remove any.
export async function DELETE(request: Request, { params }: Context) {
  const { id } = await params;
  if (!validId(id)) return response({ error: "missing" }, 404);
  const by = await albumUploader(readToken(new URL(request.url).searchParams.get("token") ?? ""));
  if (!by) return response({ error: "unauthorized" }, 401);
  const owner = await albumOwner(id);
  if (owner === undefined) return response({ error: "missing" }, 404);
  if (!by.admin && owner !== by.invitationId) return response({ error: "forbidden" }, 403);
  await deleteAlbumPhoto(id);
  return response({ ok: true });
}
