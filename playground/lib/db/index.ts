import "server-only";

import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim();

if (!databaseUrl) {
  throw new Error("DATABASE_URL is not configured for BOBO Music.");
}

const globalForMusicDatabase = globalThis as typeof globalThis & {
  musicPostgresPool?: Pool;
};

const pool = globalForMusicDatabase.musicPostgresPool ?? new Pool({
  connectionString: databaseUrl,
});

if (process.env.NODE_ENV !== "production") {
  globalForMusicDatabase.musicPostgresPool = pool;
}

export const db = drizzle({ client: pool });
