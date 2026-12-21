import { blob, index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const invitations = sqliteTable("invitations", {
  id: text("id").primaryKey(),
  groupName: text("group_name").notNull(),
  groupKey: text("group_key").notNull().unique(),
  /** The guest's email, entered by the couple; used for the invite email and as the RSVP contact. */
  email: text("email").notNull().default(""),
  token: text("token").notNull().unique(),
  guests: text("guests", { mode: "json" }).$type<StoredGuest[]>().notNull(),
  plusOne: integer("plus_one", { mode: "boolean" }).notNull(),
  companion: text("companion", { mode: "json" }).$type<Companion>().notNull(),
  journey: text("journey", { mode: "json" }).$type<Journey>(),
  /** Where attending guests are coming from and when they plan to arrive. */
  travel: text("travel", { mode: "json" }).$type<Travel>(),
  /** A song request for the afterparty. */
  song: text("song").notNull().default(""),
  note: text("note").notNull().default(""),
  revision: integer("revision").notNull().default(0),
  updatedAt: text("updated_at"),
});

export const weddingSettings = sqliteTable("wedding_settings", {
  id: integer("id").primaryKey(),
  settings: text("settings", { mode: "json" }).$type<WeddingSettings>().notNull(),
});

export const gameScores = sqliteTable("game_scores", {
  invitationId: text("invitation_id").primaryKey(),
  name: text("name").notNull(),
  score: integer("score").notNull(),
  stars: integer("stars").notNull(),
  cat: text("cat").notNull(),
  updatedAt: text("updated_at").notNull(),
});

// One headshot per guest (slot "0".."11") or plus-one (slot "companion"), for the personalized wedding gifts.
export const guestPhotos = sqliteTable("guest_photos", {
  invitationId: text("invitation_id").notNull(),
  slot: text("slot").notNull(),
  name: text("name").notNull(),
  contentType: text("content_type").notNull(),
  data: blob("data", { mode: "buffer" }).notNull(),
  updatedAt: text("updated_at").notNull(),
}, (table) => [primaryKey({ columns: [table.invitationId, table.slot] })]);

// The wedding album: the couple's photos and the ones guests add. Each photo is stored in two sizes, so the grid
// loads light and the full one is only fetched when opened.
export const albumPhotos = sqliteTable("album_photos", {
  id: text("id").primaryKey(),
  /** The invitation of the guest who added it; empty for the couple's own. */
  invitationId: text("invitation_id").notNull().default(""),
  /** Shown under the photo: the guest's name, or "Maggie & Mayne". */
  name: text("name").notNull(),
  contentType: text("content_type").notNull(),
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  data: blob("data", { mode: "buffer" }).notNull(),
  thumb: blob("thumb", { mode: "buffer" }).notNull(),
  createdAt: text("created_at").notNull(),
}, (table) => [index("album_photos_created").on(table.createdAt)]);

export type Status = "pending" | "yes" | "no";
export type GuestAnswer = { status: Status; dietary: string };
export type StoredGuest = GuestAnswer & { name: string };
export type Companion = GuestAnswer & { name: string };
export type RegistryItem = { name: string; url: string; note: string };
export type WeddingSettings = {
  date: string;
  venue: string;
  location: string;
  deadline: string;
  schedule: string;
  parking: string;
  attire: string;
  partnerEmail: string;
  registry: RegistryItem[];
  /** The landmark stories, by stop key; a missing or empty one falls back to the built-in text. */
  stories?: Partial<Record<string, StoryText>>;
  /** Overrides of the site's other text, by key of lib/copy.ts; a missing or empty one falls back to the built-in text. */
  copy?: Partial<Record<string, StoryText>>;
};
export type StoryText = { en: string; zh: string };

export type Journey = { side: "bride" | "groom"; name: string; contact: string };
export type Travel = { from: string; arrival: string };
