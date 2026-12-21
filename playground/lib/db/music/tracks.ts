import { randomUUIDv7 } from "node:crypto";
import { text, unique, uuid } from "drizzle-orm/pg-core";
import { musicSchema } from "../namespaces";

export const tracks = musicSchema.table("tracks", {
  id: uuid("id").$defaultFn(() => randomUUIDv7()).primaryKey(),
  provider: text("provider").notNull(),
  videoId: text("video_id").notNull(),
  title: text("title").notNull(),
  artistName: text("artist_name"),
}, (table) => [
  unique("tracks_provider_video_id_unique").on(table.provider, table.videoId),
]);
