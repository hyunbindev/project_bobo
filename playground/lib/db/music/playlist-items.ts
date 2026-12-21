import { randomUUIDv7 } from "node:crypto";
import { sql } from "drizzle-orm";
import { check, index, integer, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { musicSchema } from "../namespaces";
import { playlists } from "./playlists";
import { tracks } from "./tracks";

export const playlistItems = musicSchema.table("playlist_items", {
  id: uuid("id").$defaultFn(() => randomUUIDv7()).primaryKey(),
  playlistId: uuid("playlist_id").notNull().references(() => playlists.id, { onDelete: "cascade" }),
  trackId: uuid("track_id").notNull().references(() => tracks.id, { onDelete: "restrict" }),
  position: integer("position").notNull(),
  addedAt: timestamp("added_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  unique("playlist_items_playlist_track_unique").on(table.playlistId, table.trackId),
  unique("playlist_items_playlist_position_unique").on(table.playlistId, table.position),
  index("playlist_items_track_id_idx").on(table.trackId),
  check("playlist_items_position_nonnegative", sql`${table.position} >= 0`),
]);
