"use client";

import { useEffect, useRef, useState } from "react";

// The wedding album: the couple's photos after the day, and any guest's own. Guests are known by the personal
// invitation link they opened (remembered in this browser); the signed-in couple can add and remove anything.

type Photo = { id: string; name: string; width: number; height: number; mine: boolean };
export const INVITE_KEY = "wedding-invite-token";

const FULL_SIDE = 2000, THUMB_SIDE = 560;
const FULL_BYTES = 1_250_000, THUMB_BYTES = 150_000;

async function decode(file: File): Promise<{ img: CanvasImageSource; w: number; h: number; done: () => void }> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    return { img: bitmap, w: bitmap.width, h: bitmap.height, done: () => bitmap.close() };
  } catch {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    await img.decode();
    return { img, w: img.naturalWidth, h: img.naturalHeight, done: () => URL.revokeObjectURL(url) };
  }
}

// Draws the picture at most `side` px on its long side and encodes it as JPEG under `max` bytes.
async function encode(src: { img: CanvasImageSource; w: number; h: number }, side: number, max: number) {
  let scale = Math.min(1, side / Math.max(src.w, src.h));
  for (let tries = 0; tries < 6; tries++) {
    const w = Math.max(1, Math.round(src.w * scale)), h = Math.max(1, Math.round(src.h * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(src.img, 0, 0, w, h);
    for (const q of [.86, .78, .7]) {
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", q));
      if (blob && blob.size <= max) return { blob, w, h };
    }
    scale *= .8;
  }
  throw new Error("photo");
}

export function Album({ zh, admin = false }: { zh: boolean; admin?: boolean }) {
  const t = (en: string, cn: string) => zh ? cn : en;
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [canAdd, setCanAdd] = useState(false);
  // The guest's invitation token, read from this browser once mounted.
  const token = useRef<string | null>(null);
  const [progress, setProgress] = useState<{ at: number; of: number } | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const viewer = useRef<HTMLDialogElement>(null);
  const query = () => token.current ? "?token=" + encodeURIComponent(token.current) : "";

  const fetchAlbum = (q: string) => fetch("/api/album" + q, { cache: "no-store" })
    .then((res) => res.json() as Promise<{ photos?: Photo[]; canAdd?: boolean }>);
  const show = (body: { photos?: Photo[]; canAdd?: boolean }) => { setPhotos(body.photos ?? []); setCanAdd(Boolean(body.canAdd)); };
  const load = (q: string) => fetchAlbum(q).then(show, () => setPhotos([]));

  useEffect(() => {
    let saved: string | null = null;
    if (!admin) try { saved = localStorage.getItem(INVITE_KEY); } catch { /* no storage: browse only */ }
    token.current = saved;
    let live = true;
    fetchAlbum(saved ? "?token=" + encodeURIComponent(saved) : "").then((body) => { if (live) show(body); }, () => { if (live) setPhotos([]); });
    return () => { live = false; };
  }, [admin]);

  useEffect(() => {
    const d = viewer.current;
    if (!d) return;
    if (open !== null && !d.open) d.showModal();
    if (open === null && d.open) d.close();
  }, [open]);

  async function add(files: FileList | null) {
    const list = [...(files ?? [])].filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
    if (!list.length) return;
    setError("");
    let failed = 0;
    for (let i = 0; i < list.length; i++) {
      setProgress({ at: i + 1, of: list.length });
      try {
        const src = await decode(list[i]);
        try {
          const full = await encode(src, FULL_SIDE, FULL_BYTES);
          const thumb = await encode(src, THUMB_SIDE, THUMB_BYTES);
          const form = new FormData();
          form.append("full", full.blob, "photo.jpg");
          form.append("thumb", thumb.blob, "thumb.jpg");
          form.append("width", String(full.w));
          form.append("height", String(full.h));
          const res = await fetch("/api/album" + query(), { method: "POST", body: form });
          if (res.status === 403) { setError(t("You’ve added as many photos as one invitation can.", "一个邀请最多能上传这么多张啦。")); break; }
          if (!res.ok) failed++;
        } finally { src.done(); }
      } catch { failed++; }
    }
    if (failed) setError(t(`${failed} photo${failed > 1 ? "s" : ""} couldn’t be added. Try another file?`, `有 ${failed} 张没能上传，换一张试试？`));
    setProgress(null);
    if (picker.current) picker.current.value = "";
    await load(query());
  }

  async function remove(photo: Photo) {
    if (!window.confirm(t("Remove this photo from the album?", "要把这张照片从相册里删掉吗？"))) return;
    const res = await fetch(`/api/album/${photo.id}${query()}`, { method: "DELETE" });
    if (!res.ok) { setError(t("Couldn’t remove that photo.", "没能删除这张照片。")); return; }
    setOpen(null);
    await load(query());
  }

  const shown = open !== null && photos ? photos[open] : null;
  const step = (by: number) => photos && open !== null && setOpen((open + by + photos.length) % photos.length);

  return <div className="album">
    {canAdd
      ? <div className="album-add">
          <input ref={picker} id="album-picker" className="album-picker" type="file" accept="image/*" multiple onChange={(e) => void add(e.target.files)} disabled={Boolean(progress)} />
          <label htmlFor="album-picker" className="album-button" aria-disabled={Boolean(progress)}>
            {progress ? t(`Uploading ${progress.at} of ${progress.of}…`, `正在上传第 ${progress.at} 张，共 ${progress.of} 张…`) : t("Add your photos", "上传你的照片")}
          </label>
        </div>
      : !admin && <p className="album-how">{t("To add your own, open the personal invitation link we sent you once. After that you can upload right here.", "想上传照片的话，先用我们发给你的专属邀请链接打开一次网站，之后就可以在这里上传了。")}</p>}
    {error && <p className="album-error" role="alert">{error}</p>}
    {photos === null ? null : photos.length === 0
      ? <p className="album-empty">{t("No photos yet. Check back after the wedding!", "还没有照片，婚礼之后再来看看吧！")}</p>
      : <ul className="album-grid">
          {photos.map((p, i) => <li key={p.id} style={{ aspectRatio: `${p.width} / ${p.height}` }}>
            <button type="button" onClick={() => setOpen(i)} aria-label={t(`Photo from ${p.name}`, `${p.name} 上传的照片`)}>
              <img src={`/api/album/${p.id}?size=thumb`} alt="" loading="lazy" width={p.width} height={p.height} />
            </button>
          </li>)}
        </ul>}
    <dialog ref={viewer} className="album-viewer" onClose={() => setOpen(null)} onClick={(e) => { if (e.target === e.currentTarget) setOpen(null); }}
      onKeyDown={(e) => { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); }}>
      {shown && <figure>
        <img src={`/api/album/${shown.id}`} alt="" width={shown.width} height={shown.height} />
        <figcaption>
          <span>{t(`From ${shown.name}`, `${shown.name} 上传`)}</span>
          <span className="album-viewer-tools">
            {shown.mine && <button type="button" onClick={() => void remove(shown)}>{t("Remove", "删除")}</button>}
            {photos && photos.length > 1 && <>
              <button type="button" onClick={() => step(-1)} aria-label={t("Previous photo", "上一张")}>‹</button>
              <button type="button" onClick={() => step(1)} aria-label={t("Next photo", "下一张")}>›</button>
            </>}
            <button type="button" onClick={() => setOpen(null)}>{t("Close", "关闭")}</button>
          </span>
        </figcaption>
      </figure>}
    </dialog>
  </div>;
}
