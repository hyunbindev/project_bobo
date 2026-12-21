import { randomUUIDv7 } from "node:crypto";
import { text, timestamp, uuid } from "drizzle-orm/pg-core";
import { playgroundSchema } from "../namespaces";

export const users = playgroundSchema.table("users", {
  id: uuid("id").$defaultFn(() => randomUUIDv7()).primaryKey(),
  discordUserId: text("discord_user_id").notNull().unique("users_discord_user_id_unique"),
  nickname: text("nickname"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
