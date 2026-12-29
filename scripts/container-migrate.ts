import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is required");
const client = postgres(url, { max: 1, idle_timeout: 0, max_lifetime: 0 });
try {
  await client`SELECT pg_advisory_lock(761892341)`;
  await migrate(drizzle(client), { migrationsFolder: "drizzle/postgresql" });
  console.log("Database migrations completed");
} finally {
  await client.end({ timeout: 5 });
}
