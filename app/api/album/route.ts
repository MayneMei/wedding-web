import { ALBUM_PER_GUEST, addAlbumPhoto, albumCount, albumUploader, listAlbum, readAlbumUpload, response } from "@/lib/wedding-server";
import { readToken } from "@/lib/wedding-shared";

export const dynamic = "force-dynamic";

const tokenFrom = (request: Request) => readToken(new URL(request.url).searchParams.get("token") ?? "");

// The album, newest first. With a guest's token (or for the signed-in couple) it also says which photos they may remove.
export async function GET(request: Request) {
  const [photos, by] = await Promise.all([listAlbum(), albumUploader(tokenFrom(request))]);
  return response({
    canAdd: Boolean(by),
    photos: photos.map(({ id, invitationId, name, width, height }) => ({
      id, name, width, height, mine: Boolean(by && (by.admin || (invitationId && invitationId === by.invitationId))),
    })),
  });
}

// Adds one photo (multipart: full, thumb, width, height), sized in the browser.
export async function POST(request: Request) {
  const by = await albumUploader(tokenFrom(request));
  if (!by) return response({ error: "unauthorized" }, 401);
  if (!by.admin && await albumCount(by.invitationId) >= ALBUM_PER_GUEST) return response({ error: "full" }, 403);
  const photo = await readAlbumUpload(request);
  if (!photo) return response({ error: "photo" }, 400);
  const id = await addAlbumPhoto(by, photo);
  return response({ ok: true, id });
}
