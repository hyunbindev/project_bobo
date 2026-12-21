import { randomUUIDv7 } from "node:crypto";
import { sql } from "drizzle-orm";
import { check, index, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { users } from "../identity/users";
import { musicSchema } from "../namespaces";

export const playlistKind = musicSchema.enum("playlist_kind", ["default", "custom"]);

export const playlists = musicSchema.table("playlists", {
  id: uuid("id").$defaultFn(() => randomUUIDv7()).primaryKey(),
  ownerUserId: uuid("owner_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  kind: playlistKind("kind").notNull().default("custom"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().$onUpdate(() => new Date()).notNull(),
}, (table) => [
  index("playlists_owner_user_id_idx").on(table.ownerUserId),
  uniqueIndex("playlists_one_default_per_owner").on(table.ownerUserId).where(sql`${table.kind} = 'default'`),
  check("playlists_name_nonblank", sql`btrim(${table.name}) <> ''`),
]);
