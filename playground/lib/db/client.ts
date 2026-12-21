import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const state = globalThis as typeof globalThis & { playgroundDbPool?: Pool };

export function getPlaygroundDb() {
  const connectionString = process.env.PLAYGROUND_DATABASE_URL?.trim();
  if (!connectionString) throw new Error("PLAYGROUND_DATABASE_URL is not configured.");

  state.playgroundDbPool ??= new Pool({ connectionString, connectionTimeoutMillis: 5000 });
  return drizzle(state.playgroundDbPool);
}
