import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");
  return drizzle(postgres(url, { max: 10, idle_timeout: 20 }), { schema });
}
let db: ReturnType<typeof connect> | undefined;
export function getDb() {
  return db ??= connect();
}
