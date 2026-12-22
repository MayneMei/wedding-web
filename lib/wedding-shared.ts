import type { Companion, GuestAnswer, StoredGuest, StoryText, WeddingSettings } from "@/db/schema";

export type Reply = {
  guests: GuestAnswer[];
  companion: Companion;
  note: string;
  journey?: import("@/db/schema").Journey | null;
  travel?: import("@/db/schema").Travel | null;
  song?: string;
  lang?: "en" | "zh";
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
  deadline: "2027-02-23",
  schedule: "",
  parking: "",
  attire: "",
  partnerEmail: "",
  registry: [],
};

// The journey's stops, in order, with the story each landmark's card tells. The admin can rewrite any story
// (Wedding settings), and what they save in settings.stories wins over these.
export const storyStops = [
  { key: "ann-arbor", title: "Ann Arbor", zh: "安娜堡" },
  { key: "china", title: "Guangzhou & Xiamen", zh: "广州与厦门" },
  { key: "japan", title: "Japan", zh: "日本" },
  { key: "europe", title: "Europe", zh: "欧洲" },
  { key: "hollywood", title: "Los Angeles", zh: "洛杉矶" },
  { key: "bay-area", title: "Bay Area", zh: "湾区" },
] as const;
export type StopKey = typeof storyStops[number]["key"];

export const defaultStories: Record<StopKey, StoryText> = {
  "ann-arbor": { en: "Where we met.", zh: "我们相遇的地方。" },
  china: {
    en: "Our first trip together: dim sum and lemon tea in Guangzhou, then a wander around Gulangyu in Xiamen.",
    zh: "我们第一次一起旅行。在广州品早茶、尝肠粉、喝柠檬茶，又去厦门漫步鼓浪屿。",
  },
  japan: {
    en: "Our first trip abroad together, which doubled as Maggie’s graduation trip.",
    zh: "我们第一次一起出国旅行，也是 Maggie 的毕业旅行。",
  },
  europe: {
    en: "Maggie left to study abroad here when they had been dating for just a month, and so the long distance began. Later, on Mayne’s graduation trip, she took him to all the places she’d shown him over video calls: Barcelona, Geneva, Paris, and a croissant whenever their feet got tired.",
    zh: "两人相恋刚满一个月，Maggie 便来到这里交换学习，异地恋由此开始。后来 Mayne 毕业旅行，Maggie 带他走过那些曾在视频里分享过的地方：巴塞罗那、日内瓦、巴黎。走累了，便在街角买一个可颂。",
  },
  hollywood: {
    en: "Maggie headed to Los Angeles first for her master’s at USC, while Mayne was up north, interning in the Bay Area.",
    zh: "Maggie 先来到洛杉矶，在 USC 攻读硕士；那时 Mayne 正在湾区实习。",
  },
  "bay-area": {
    en: "Over the Golden Gate and home: the Bay Area is where we live now.",
    zh: "穿过金门大桥，便是我们如今的家：湾区。",
  },
};

/** The story a stop's card tells, in one language: the admin's text if there is one, else the built-in one. */
export function storyText(settings: Pick<WeddingSettings, "stories">, key: StopKey, zh: boolean) {
  const lang = zh ? "zh" : "en";
  return settings.stories?.[key]?.[lang]?.trim() || defaultStories[key][lang];
}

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
  const { date, venue, location, deadline, schedule, parking, attire, registry, stories, copy } = settings;
  return { date, venue, location, deadline, schedule, parking, attire, registry, stories, copy };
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
