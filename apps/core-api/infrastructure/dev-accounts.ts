import { env } from "cloudflare:workers";
import { z } from "zod";
import { getDb } from "../../../db";
import { passwordHashPattern } from "./dev-password";
import { accounts } from "../../../db/schema";

const baseRoles = ["admin", "customer", "service"] as const;
const entries = z
  .array(
    z.object({
      id: z.string().uuid(),
      email: z.string().email(),
      role: z.enum(baseRoles),
      passwordHash: z.string().regex(passwordHashPattern),
    }),
  )
  .length(3)
  .refine((a) => new Set(a.map((e) => e.role)).size === 3 && new Set(a.map((e) => e.email.toLowerCase())).size === 3);

/** Bootstrap only missing base accounts. Never share a request-bound D1 promise. */
export async function ensureDevAccounts() {
  if (!env.DEV_BOOTSTRAP) return;
  const db = getDb();
  const existing = new Set((await db.select({ role: accounts.role }).from(accounts)).map((a) => a.role));
  if (baseRoles.every((role) => existing.has(role))) return;
  let raw: unknown;
  try {
    raw = JSON.parse(env.DEV_BOOTSTRAP);
  } catch {
    throw new Error("Initial account configuration is invalid");
  }
  const parsed = entries.safeParse(raw);
  if (!parsed.success) throw new Error("Initial account configuration is invalid");
  const missing = parsed.data.filter((a) => !existing.has(a.role)).map((a) => ({ ...a, email: a.email.toLowerCase() }));
  if (missing.length) await db.insert(accounts).values(missing).onConflictDoNothing();
}
