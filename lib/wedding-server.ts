import { env } from "cloudflare:workers";
import { and, asc, count, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { signedInEmail } from "./admin-auth";
import { getDb } from "@/db";
import { albumPhotos, gameScores, guestPhotos, invitations, weddingSettings } from "@/db/schema";
import { copyKeys } from "./copy";
import { defaultSettings, emptyCompanion, makeToken, storyStops, type StopKey } from "./wedding-shared";

export const answerSchema = z.object({
  status: z.enum(["pending", "yes", "no"]),
  dietary: z.string().trim().max(350),
});

export const replySchema = z.object({
  guests: z.array(answerSchema).min(1).max(12),
  companion: answerSchema.extend({ name: z.string().trim().max(100) }),
  note: z.string().trim().max(800),
  journey: z.object({ side: z.enum(["bride", "groom"]), name: z.string().trim().min(1).max(100), contact: z.string().trim().max(150) }).optional().nullable(),
  travel: z.object({
    from: z.string().trim().max(120),
    arrival: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]),
  }).optional().nullable(),
  song: z.string().trim().max(200).optional(),
  /** The language the guest replied in, for their confirmation email. */
  lang: z.enum(["en", "zh"]).optional(),
  revision: z.number().int().nonnegative(),
});

const name = z.string().trim().min(1).max(100);
const optionalEmail = z.union([z.literal(""), z.string().trim().toLowerCase().email().max(254)]);
export const groupSchema = z.object({
  groupName: name,
  names: z.array(name).min(1).max(12),
  plusOne: z.boolean(),
  email: optionalEmail.default(""),
});

const calendarDate = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
});
export const settingsSchema = z.object({
  date: calendarDate,
  venue: name,
  location: name,
  deadline: calendarDate,
  schedule: z.string().trim().max(1200),
  parking: z.string().trim().max(1200),
  attire: z.string().trim().max(1200),
  partnerEmail: z.union([z.string().trim().email(), z.literal("")]),
  registry: z.array(z.object({
    name,
    url: z.union([z.literal(""), z.string().trim().max(1500).url().refine((value) => /^https:\/\//i.test(value))]),
    note: z.string().trim().max(250),
  })).max(20),
  stories: z.record(z.enum(storyStops.map((stop) => stop.key) as [StopKey, ...StopKey[]]), z.object({
    en: z.string().trim().max(1200),
    zh: z.string().trim().max(1200),
  })).optional(),
  copy: z.record(z.enum(copyKeys), z.object({
    en: z.string().trim().max(1200),
    zh: z.string().trim().max(1200),
  })).optional(),
}).refine((value) => !value.deadline || value.deadline <= value.date);

export async function settings() {
  const [row] = await getDb().select().from(weddingSettings).where(eq(weddingSettings.id, 1));
  return { ...defaultSettings, ...row?.settings, deadline: row?.settings?.deadline || defaultSettings.deadline };
}

export async function saveSettings(value: z.infer<typeof settingsSchema>) {
  await getDb().insert(weddingSettings).values({ id: 1, settings: value })
    .onConflictDoUpdate({ target: weddingSettings.id, set: { settings: value } });
}

export async function adminIdentity() {
  const signedIn = await signedInEmail();
  if (!signedIn) return { signedIn: false, role: null };
  const email = signedIn.trim().toLowerCase();
  const owner = env.WEDDING_OWNER_EMAIL?.trim().toLowerCase();
  if (!owner) return { signedIn: true, role: null };
  if (email === owner) return { signedIn: true, role: "owner" as const };
  const config = await settings();
  const partner = config.partnerEmail.trim().toLowerCase();
  return { signedIn: true, role: partner === email ? "partner" as const : null };
}

export function response(data: object, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function readJson(request: Request) {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return null;
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return null;
  if (request.headers.get("sec-fetch-site") === "cross-site") return null;

  if (!request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let body = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 96_000) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode());
  } catch {
    return null;
  }
}

export type Record = typeof invitations.$inferSelect;

export function publicInvite({ groupName, email, guests, plusOne, companion, note, journey, travel, song, revision, updatedAt }: Record) {
  return { groupName, email, guests, plusOne, companion, note, journey, travel, song, revision, updatedAt };
}

export function adminInvite(row: Record) {
  return { ...publicInvite(row), id: row.id, token: row.token };
}

export async function invitationByToken(token: string) {
  const [record] = await getDb().select().from(invitations).where(eq(invitations.token, token));
  return record;
}

export async function invitationById(id: string) {
  const [record] = await getDb().select().from(invitations).where(eq(invitations.id, id));
  return record;
}

export async function allInvitations() {
  const db = getDb();
  const [rows, photos] = await Promise.all([
    db.select().from(invitations).orderBy(asc(invitations.groupName)),
    db.select({ invitationId: guestPhotos.invitationId, slot: guestPhotos.slot }).from(guestPhotos),
  ]);
  const slots = new Map<string, string[]>();
  for (const photo of photos) slots.set(photo.invitationId, [...(slots.get(photo.invitationId) ?? []), photo.slot]);
  return rows.map((row) => ({ ...adminInvite(row), photos: slots.get(row.id) ?? [] }));
}

export async function createInvitations(groups: z.infer<typeof groupSchema>[]) {
  const records = groups.map(({ groupName, names, plusOne, email }) => ({
    id: crypto.randomUUID(),
    groupName,
    email,
    // One invitation per email; without an email, one per group name.
    groupKey: email ? `email:${email}` : groupName.normalize("NFKC").toLowerCase(),
    token: makeToken(names[0] ?? groupName),
    guests: names.map((guest) => ({ name: guest, status: "pending" as const, dietary: "" })),
    plusOne,
    companion: emptyCompanion,
  }));
  const db = getDb();
  const queries = records.map((row) => db.insert(invitations).values(row)
    .onConflictDoNothing({ target: invitations.groupKey }).returning({ id: invitations.id }));
  const [first, ...rest] = queries;
  if (!first) return 0;
  const results = await db.batch([first, ...rest]);
  return results.filter((rows) => rows.length !== 0).length;
}

/** Deletes an invitation together with its headshots and leaderboard score. Its link stops working. */
export async function deleteInvitation(id: string) {
  const db = getDb();
  await db.batch([
    db.delete(guestPhotos).where(eq(guestPhotos.invitationId, id)),
    db.delete(gameScores).where(eq(gameScores.invitationId, id)),
    db.delete(invitations).where(eq(invitations.id, id)),
  ]);
}

export async function writeReply(row: Record, data: z.infer<typeof replySchema>, guestMode: boolean) {
  if (data.revision !== row.revision) return { error: "conflict" as const };
  if (data.guests.length !== row.guests.length) return { error: "invalid" as const };
  if (guestMode && data.guests.some((guest) => guest.status === "pending")) {
    return { error: "attendance" as const };
  }
  const guestJourney = guestMode && Boolean(data.journey);
  // Personal links already know who the guest is: fall back to the email the couple entered.
  const journey = data.journey ? { ...data.journey, contact: data.journey.contact || row.email } : row.journey;
  const anyoneComing = data.guests.some((guest) => guest.status === "yes");
  // Travel plans only matter for people who are coming; the dashboard editor leaves them untouched.
  const travel = data.travel === undefined ? row.travel : anyoneComing && data.travel && (data.travel.from || data.travel.arrival) ? data.travel : null;
  const invitesCompanion = (row.plusOne || guestJourney) && data.guests.some((guest) => guest.status === "yes");
  if (invitesCompanion && guestMode && data.companion.status === "pending") {
    return { error: "companion" as const };
  }
  if (invitesCompanion && data.companion.status === "yes" && !data.companion.name) {
    return { error: "companion_name" as const };
  }

  const guests = row.guests.map((guest, index) => ({
    name: guest.name,
    status: data.guests[index].status,
    dietary: data.guests[index].status === "yes" ? data.guests[index].dietary : "",
  }));
  const companion = invitesCompanion ? {
    status: data.companion.status,
    name: data.companion.status === "yes" ? data.companion.name : "",
    dietary: data.companion.status === "yes" ? data.companion.dietary : "",
  } : emptyCompanion;
  const [updated] = await getDb().update(invitations)
    .set({ guests, companion, plusOne: row.plusOne || (guestJourney && invitesCompanion), note: data.note, journey, travel, song: data.song === undefined ? row.song : anyoneComing ? data.song : "", revision: row.revision + 1, updatedAt: new Date().toISOString() })
    .where(and(eq(invitations.id, row.id), eq(invitations.revision, row.revision)))
    .returning();
  if (!updated) return { error: "conflict" as const };
  return { updated };
}

// ---------- Guest headshots for the personalized gifts ----------
export const PHOTO_MAX_BYTES = 450_000;
export const photoSlotSchema = z.union([z.literal("companion"), z.string().regex(/^(?:[0-9]|1[01])$/)]);

function sniffImage(bytes: Uint8Array) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  const tag = (from: number) => String.fromCharCode(...bytes.slice(from, from + 4));
  if (tag(0) === "RIFF" && tag(8) === "WEBP") return "image/webp";
  return null;
}

/** Reads a same-origin image upload of at most PHOTO_MAX_BYTES. Returns null if it isn't one. */
export async function readImage(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return null;
  if (request.headers.get("sec-fetch-site") === "cross-site") return null;
  if (Number(request.headers.get("content-length") ?? 0) > PHOTO_MAX_BYTES || !request.body) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > PHOTO_MAX_BYTES) { await reader.cancel(); return null; }
      chunks.push(value);
    }
  } catch {
    return null;
  }
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) { bytes.set(chunk, at); at += chunk.byteLength; }
  const contentType = sniffImage(bytes);
  return contentType ? { bytes, contentType } : null;
}

/** The display name for a photo slot, or null if this invitation has no such guest. */
export function photoSlotName(row: Record, slot: string) {
  if (slot === "companion") return row.companion.name || `${row.guests[0]?.name ?? row.groupName} +1`;
  return row.guests[Number(slot)]?.name ?? null;
}

export async function photoSlots(invitationId: string) {
  const rows = await getDb().select({ slot: guestPhotos.slot }).from(guestPhotos).where(eq(guestPhotos.invitationId, invitationId));
  return rows.map((row) => row.slot);
}

export async function savePhoto(row: Record, slot: string, image: { bytes: Uint8Array; contentType: string }) {
  const name = photoSlotName(row, slot);
  if (!name) return false;
  const value = { name, contentType: image.contentType, data: Buffer.from(image.bytes), updatedAt: new Date().toISOString() };
  await getDb().insert(guestPhotos).values({ invitationId: row.id, slot, ...value })
    .onConflictDoUpdate({ target: [guestPhotos.invitationId, guestPhotos.slot], set: value });
  return true;
}

export async function getPhoto(invitationId: string, slot: string) {
  const [photo] = await getDb().select().from(guestPhotos)
    .where(and(eq(guestPhotos.invitationId, invitationId), eq(guestPhotos.slot, slot)));
  return photo;
}

export async function deletePhoto(invitationId: string, slot: string) {
  await getDb().delete(guestPhotos).where(and(eq(guestPhotos.invitationId, invitationId), eq(guestPhotos.slot, slot)));
}

export function photoResponse(photo: typeof guestPhotos.$inferSelect, download?: string) {
  const headers: HeadersInit = {
    "Content-Type": photo.contentType,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (download) {
    const ext = photo.contentType.split("/")[1].replace("jpeg", "jpg");
    headers["Content-Disposition"] = `attachment; filename="${download}.${ext}"; filename*=UTF-8''${encodeURIComponent(`${download}.${ext}`)}`;
  }
  return new Response(new Uint8Array(photo.data), { headers });
}

// ---------- The wedding album ----------
// Photos are resized in the browser before they're sent: a full size (at most ALBUM_FULL_BYTES) and a thumbnail.
export const ALBUM_FULL_BYTES = 1_300_000;
export const ALBUM_THUMB_BYTES = 160_000;
/** How many photos one invitation may add, so one guest can't fill the album. */
export const ALBUM_PER_GUEST = 80;
export const COUPLE = "Maggie & Mayne";

/** Who may add to and remove from the album: a guest by their invitation token, or the couple when signed in. */
export async function albumUploader(token: string | null) {
  if (token) {
    const invite = await invitationByToken(token);
    if (invite) return { invitationId: invite.id, name: invite.journey?.name || invite.guests[0]?.name || invite.groupName, admin: false };
  }
  const identity = await adminIdentity();
  return identity.role ? { invitationId: "", name: COUPLE, admin: true } : null;
}

/** Reads an album upload (multipart: full, thumb, width, height). Returns null if it isn't a valid one. */
export async function readAlbumUpload(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return null;
  if (request.headers.get("sec-fetch-site") === "cross-site") return null;
  const length = Number(request.headers.get("content-length") ?? NaN);
  if (!(length > 0) || length > ALBUM_FULL_BYTES + ALBUM_THUMB_BYTES + 4_000) return null;
  let form: FormData;
  try { form = await request.formData(); } catch { return null; }
  const full = form.get("full"), thumb = form.get("thumb");
  const width = Number(form.get("width")), height = Number(form.get("height"));
  if (!(full instanceof File) || !(thumb instanceof File)) return null;
  if (full.size > ALBUM_FULL_BYTES || thumb.size > ALBUM_THUMB_BYTES) return null;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > 4000 || height > 4000) return null;
  const data = new Uint8Array(await full.arrayBuffer()), small = new Uint8Array(await thumb.arrayBuffer());
  const contentType = sniffImage(data);
  if (!contentType || sniffImage(small) !== contentType) return null;
  return { data, thumb: small, contentType, width, height };
}

export async function albumCount(invitationId: string) {
  const [row] = await getDb().select({ n: count() }).from(albumPhotos).where(eq(albumPhotos.invitationId, invitationId));
  return row?.n ?? 0;
}

export async function addAlbumPhoto(by: { invitationId: string; name: string }, photo: NonNullable<Awaited<ReturnType<typeof readAlbumUpload>>>) {
  const id = crypto.randomUUID();
  await getDb().insert(albumPhotos).values({
    id, invitationId: by.invitationId, name: by.name, contentType: photo.contentType, width: photo.width, height: photo.height,
    data: Buffer.from(photo.data), thumb: Buffer.from(photo.thumb), createdAt: new Date().toISOString(),
  });
  return id;
}

/** Every photo, newest first, without the pictures themselves. */
export async function listAlbum() {
  return getDb().select({ id: albumPhotos.id, invitationId: albumPhotos.invitationId, name: albumPhotos.name, width: albumPhotos.width, height: albumPhotos.height, createdAt: albumPhotos.createdAt })
    .from(albumPhotos).orderBy(desc(albumPhotos.createdAt)).limit(1000);
}

export async function albumPicture(id: string, size: "full" | "thumb") {
  const [row] = await getDb().select({ contentType: albumPhotos.contentType, picture: size === "thumb" ? albumPhotos.thumb : albumPhotos.data })
    .from(albumPhotos).where(eq(albumPhotos.id, id));
  return row;
}

export async function albumOwner(id: string) {
  const [row] = await getDb().select({ invitationId: albumPhotos.invitationId }).from(albumPhotos).where(eq(albumPhotos.id, id));
  return row?.invitationId;
}

export async function deleteAlbumPhoto(id: string) {
  await getDb().delete(albumPhotos).where(eq(albumPhotos.id, id));
}
