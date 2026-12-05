import type { Companion, GuestAnswer, StoredGuest, WeddingSettings } from "@/db/schema";

export type Reply = {
  guests: GuestAnswer[];
  companion: Companion;
  note: string;
  journey?: import("@/db/schema").Journey | null;
  travel?: import("@/db/schema").Travel | null;
  song?: string;
  revision: number;
};

export type Invite = Omit<Reply, "guests"> & {
  groupName: string;
  /** The guest's email as entered by the couple ("" if none). */
  email?: string;
  guests: StoredGuest[];
  plusOne: boolean;
  updatedAt: string | null;
  /** Photo slots ("0".."11" or "companion") that already have a headshot. */
  photos?: string[];
};

export type AdminInvite = Invite & { id: string; token: string };
export type GuestSettings = Omit<WeddingSettings, "partnerEmail">;

export const defaultSettings: WeddingSettings = {
  date: "2027-04-23",
  venue: "Brindare Napa Valley",
  location: "St. Helena, California",
  deadline: "",
  schedule: "",
  parking: "",
  attire: "",
  partnerEmail: "",
  registry: [],
};

export const emptyCompanion: Companion = { name: "", status: "pending", dietary: "" };
// Invitation links: the original 48-hex-character tokens, or a readable "Guest-Name-k7m2q9x4tz" form where the
// random 10-character tail keeps links unguessable.
export const tokenPattern = /^(?:[a-f0-9]{48}|[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*-[a-z2-9]{10})$/u;

/** Normalizes a token from a URL (which may arrive percent-encoded) and returns it if it is well-formed. */
export function readToken(raw: string) {
  let token = raw;
  try { if (token.includes("%")) token = decodeURIComponent(token); } catch { return null; }
  token = token.normalize("NFC");
  return token.length <= 140 && tokenPattern.test(token) ? token : null;
}

/** A readable, unguessable invitation token built from the guest's name. */
export function makeToken(name: string) {
  const slug = name.normalize("NFKC").trim()
    .replace(/[\s_.]+/g, "-")
    .replace(/[^\p{L}\p{N}-]/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  const base = Array.from(slug).slice(0, 40).join("").replace(/-$/, "") || "guest";
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const tail = Array.from(crypto.getRandomValues(new Uint8Array(10)), (byte) => alphabet[byte % alphabet.length]).join("");
  return `${base}-${tail}`.normalize("NFC");
}

export function guestSettings(settings: WeddingSettings): GuestSettings {
  const { date, venue, location, deadline, schedule, parking, attire, registry } = settings;
  return { date, venue, location, deadline, schedule, parking, attire, registry };
}

export function deadlineClosed(deadline: string, now = new Date()) {
  if (!deadline) return false;
  const localDate = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => localDate.find((item) => item.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}` > deadline;
}

export function dateLabel(date: string, zh = false, short = false) {
  if (!date) return "";
  return new Intl.DateTimeFormat(zh ? "zh-CN" : "en-US", {
    timeZone: "UTC",
    year: "numeric",
    month: short ? "short" : "long",
    day: "numeric",
    ...(short ? {} : { weekday: "long" }),
  }).format(new Date(`${date}T12:00:00Z`));
}
