import { pgTable, text, integer, jsonb, timestamp, boolean } from "drizzle-orm/pg-core";
import type { Role } from "../packages/contracts/identity";
import type { Snapshot, CustomerProfile } from "../packages/contracts";

export const accounts = pgTable("accounts", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  role: text("role").$type<Role>().notNull(),
  passwordHash: text("password_hash").notNull(),
  mustChange: boolean("must_change").notNull().default(true),
  attempts: integer("attempts").notNull().default(0),
  blockedUntil: timestamp("blocked_until", { withTimezone: true }),
  profile: jsonb("profile").$type<CustomerProfile>(),
});
export const sessions = pgTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  accountId: text("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { withTimezone: true }).notNull(),
});
export const workspaces = pgTable("platform_state", {
  id: text("id").primaryKey(),
  version: integer("version").notNull(),
  data: jsonb("data").$type<Snapshot>().notNull(),
});
export const metadata = pgTable("metadata", {
  id: text("id").primaryKey(),
  value: text("value").notNull(),
});
export const media = pgTable("media", {
  id: text("id").primaryKey(),
  owner: text("owner").notNull().references(() => accounts.id),
  mime: text("mime").notNull(),
  content: text("content").notNull(),
  objectKey: text("object_key"),
});
