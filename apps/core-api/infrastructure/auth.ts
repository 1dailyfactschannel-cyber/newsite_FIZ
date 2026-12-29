import { randomBytes, scryptSync, timingSafeEqual, createHash, randomUUID } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { getDb } from "../../../db";
import { accounts, sessions } from "../../../db/schema";

import type { Role, Identity } from "../../../packages/contracts/identity";
export type { Role, Identity } from "../../../packages/contracts/identity";
export const sessionCookie = "pc_session";
const digest = (v: string) => createHash("sha256").update(v).digest("hex");
export function hashPassword(password: string) {
  if (password.length < 12 || password.length > 128) throw new Error("Пароль должен содержать от 12 до 128 символов");
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + scryptSync(password, salt, 64).toString("hex");
}
export function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash || password.length > 128) return false;
  const expected = Buffer.from(hash, "hex"), actual = scryptSync(password, salt, 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
export function home(role: Role) { return role === "customer" ? "/lk" : "/" + role; }
export function safeNext(role: Role, value: string) {
  try {
    const url = new URL(value, "https://local.invalid");
    if (url.origin !== "https://local.invalid" || !value.startsWith("/") || value.startsWith("//")) return home(role);
    const valid = role === "customer" ? ["/", "/lk", "/cloud", "/catalog"].includes(url.pathname) || url.pathname.startsWith("/catalog/") : url.pathname === home(role);
    return valid ? url.pathname + url.search + url.hash : home(role);
  } catch { return home(role); }
}
export async function authenticate(email: string, password: string, role: Role) {
  const db = getDb();
  const [account] = await db.select().from(accounts).where(eq(accounts.email, email.trim().toLowerCase())).limit(1);
  if (!account || account.role !== role || (account.blockedUntil && account.blockedUntil > new Date())) return null;
  if (!verifyPassword(password, account.passwordHash)) {
    const attempts = account.attempts + 1;
    await db.update(accounts).set({ attempts: attempts >= 5 ? 0 : attempts, blockedUntil: attempts >= 5 ? new Date(Date.now() + 900000) : null }).where(eq(accounts.id, account.id));
    return null;
  }
  await db.update(accounts).set({ attempts: 0, blockedUntil: null }).where(eq(accounts.id, account.id));
  const token = randomBytes(32).toString("hex");
  await db.insert(sessions).values({ tokenHash: digest(token), accountId: account.id, expires: new Date(Date.now() + 8 * 3600000) });
  return { token, mustChange: account.mustChange };
}
export async function sessionIdentity(token?: string): Promise<Identity | null> {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const [row] = await getDb().select({ id: accounts.id, email: accounts.email, role: accounts.role, mustChange: accounts.mustChange })
    .from(sessions).innerJoin(accounts, eq(accounts.id, sessions.accountId))
    .where(and(eq(sessions.tokenHash, digest(token)), gt(sessions.expires, new Date()))).limit(1);
  return row ?? null;
}
export async function revoke(token?: string) {
  if (token) await getDb().delete(sessions).where(eq(sessions.tokenHash, digest(token)));
}
export async function provision(email: string, role: Role, password: string) {
  await getDb().insert(accounts).values({ id: randomUUID(), email: email.toLowerCase(), role, passwordHash: hashPassword(password) });
}
export async function changePassword(user: Identity, password: string) {
  const db = getDb();
  await db.transaction(async tx => {
    const [account] = await tx.select().from(accounts).where(eq(accounts.id,user.id)).for("update");
    if (!account || !account.mustChange || verifyPassword(password,account.passwordHash)) throw new Error("Установите новый пароль");
    await tx.update(accounts).set({ passwordHash: hashPassword(password), mustChange: false }).where(eq(accounts.id, user.id));
    await tx.delete(sessions).where(eq(sessions.accountId, user.id));
  });
}
