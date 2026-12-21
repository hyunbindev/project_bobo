import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { defineConfig } from "drizzle-kit";

if (existsSync(".env.local")) loadEnvFile(".env.local");

const url = process.env.PLAYGROUND_DATABASE_URL?.trim();

export default defineConfig({
  dialect: "postgresql",
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  schemaFilter: ["playground", "music"],
  migrations: { schema: "playground", table: "__drizzle_migrations" },
  ...(url ? { dbCredentials: { url } } : {}),
});
