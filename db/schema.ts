import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import type { AccountRole } from "../packages/contracts/identity";
import type { Snapshot, CustomerProfile } from "../packages/contracts";
const id = () => text("id").primaryKey();
const str = (name: string) => text(name).notNull();
export const orders = sqliteTable("orders", {
  id: id(),
  customer: str("customer"),
  email: str("email"),
  city: str("city"),
  product: str("product"),
  plan: str("plan"),
  quantity: integer("quantity").notNull(),
  services: str("services"),
  amount: integer("amount").notNull(),
  stage: str("stage"),
  payment: str("payment"),
  delivery: str("delivery"),
  manager: str("manager"),
  created: str("created"),
  history: str("history"),
});
export const tickets = sqliteTable("tickets", {
  id: id(),
  customer: str("customer"),
  orderId: str("order_id"),
  subject: str("subject"),
  kind: str("kind"),
  status: str("status"),
  priority: str("priority"),
  partner: str("partner"),
  owner: str("owner"),
  message: str("message"),
  created: str("created"),
  history: str("history"),
});
export const plans = sqliteTable("plans", {
  id: id(),
  name: str("name"),
  price: integer("price").notNull(),
  description: str("description"),
  features: str("features"),
  version: integer("version").notNull(),
});
export const articles = sqliteTable("articles", {
  id: id(),
  kind: str("kind"),
  title: str("title"),
  category: str("category"),
  summary: str("summary"),
  body: str("body"),
  status: str("status"),
  cover: str("cover"),
  updated: str("updated"),
  position: integer("position").notNull(),
});
export const partners = sqliteTable("partners", {
  id: id(),
  name: str("name"),
  city: str("city"),
  address: str("address"),
  schedule: str("schedule"),
  services: str("services"),
  price: str("price"),
  fieldService: integer("field_service", { mode: "boolean" }).notNull(),
  status: str("status"),
  email: str("email"),
});
export const devices = sqliteTable("devices", {
  id: id(),
  customer: str("customer"),
  model: str("model"),
  serial: str("serial"),
  location: str("location"),
  status: str("status"),
  version: str("version"),
  warranty: str("warranty"),
});
export const documents = sqliteTable("documents", {
  id: id(),
  orderId: str("order_id"),
  customer: str("customer"),
  title: str("title"),
  status: str("status"),
  notes: str("notes"),
  fileName: str("file_name"),
  updated: str("updated"),
});
export const audit = sqliteTable("audit", {
  id: id(),
  action: str("action"),
  entity: str("entity"),
  created: str("created"),
});
export const customers = sqliteTable("customers", {
  id: id(),
  name: str("name"),
  email: str("email"),
  city: str("city"),
});
export const legacyMetadata = sqliteTable("metadata", {
  id: id(),
  value: str("value"),
});

// Private, bounded demo snapshots. The original shared tables remain archival.
export const legacyWorkspaces = sqliteTable("demo_workspaces", {
  id: id(),
  version: integer("version").notNull(),
  data: str("data"),
});

// Independent clean dev tables. Historical tables are never read by the new application.
export const accounts = sqliteTable("dev_accounts", {
  id: id(),
  email: str("email").unique(),
  role: str("role").$type<AccountRole>(),
  passwordHash: str("password_hash"),
  mustChange: integer("must_change", { mode: "boolean" }).notNull().default(true),
  attempts: integer("attempts").notNull().default(0),
  blockedUntil: integer("blocked_until", { mode: "timestamp_ms" }),
  profile: text("profile", { mode: "json" }).$type<CustomerProfile>(),
});
export const sessions = sqliteTable("dev_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  accountId: str("account_id").references(() => accounts.id, { onDelete: "cascade" }),
  expires: integer("expires", { mode: "timestamp_ms" }).notNull(),
});
export const workspaces = sqliteTable("dev_platform_state", {
  id: id(),
  version: integer("version").notNull(),
  data: text("data", { mode: "json" }).$type<Snapshot>().notNull(),
});
export const metadata = sqliteTable("dev_metadata", { id: id(), value: str("value") });
export const media = sqliteTable("dev_media", {
  id: id(),
  owner: str("owner").references(() => accounts.id),
  mime: str("mime"),
  objectKey: str("object_key"),
});
