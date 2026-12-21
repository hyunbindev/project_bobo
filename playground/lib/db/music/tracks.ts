import { randomUUIDv7 } from "node:crypto";
import { sql } from "drizzle-orm";
import { check, integer, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { musicSchema } from "../namespaces";

export const tracks = musicSchema.table("tracks", {
  id: uuid("id").$defaultFn(() => randomUUIDv7()).primaryKey(),
  provider: text("provider").notNull(),
  videoId: text("video_id").notNull(),
  title: text("title").notNull(),
  artistName: text("artist_name"),
  thumbnailUrl: text("thumbnail_url"),
  durationSeconds: integer("duration_seconds"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  unique("tracks_provider_video_id_unique").on(table.provider, table.videoId),
  check("tracks_duration_nonnegative", sql`${table.durationSeconds} >= 0`),
]);
