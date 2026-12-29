import { defineConfig } from "drizzle-kit";
export default defineConfig({
  schema: "./db/schema.ts",
  out: "./drizzle/postgresql",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL || "" },
});
