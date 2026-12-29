import { randomBytes, createHash } from "node:crypto";
import { ensureDevAccounts } from "./dev-accounts";
import { hashPassword, isLegacyPasswordHash, verifyPassword } from "./dev-password";
import { and, eq, gt, sql } from "drizzle-orm";
import { getDb } from "../../../db";
import { accounts, sessions } from "../../../db/schema";

import { accountSurface, type Role, type Identity } from "../../../packages/contracts/identity";
import { readWorkspace } from "./repository";
import { activeOperator } from "../domain/operator-access";
export type { Role, Identity } from "../../../packages/contracts/identity";
const digest = (v: string) => createHash("sha256").update(v).digest("hex");
export function home(role: Role) {
  return role === "customer" ? "/lk" : "/" + role;
}
export function safeNext(role: Role, value: string) {
  try {
    const url = new URL(value, "https://local.invalid");
    if (url.origin !== "https://local.invalid" || !value.startsWith("/") || value.startsWith("//")) return home(role);
    const valid =
      role === "customer"
        ? ["/", "/lk", "/cloud", "/catalog"].includes(url.pathname) || url.pathname.startsWith("/catalog/")
        : url.pathname === home(role);
    return valid ? url.pathname + url.search + url.hash : home(role);
  } catch {
    return home(role);
  }
}
export async function authenticate(email: string, password: string, role: Role) {
  if (email.length > 254 || password.length > 128 || !password) return null;
  const db = getDb();
  const address = email.trim().toLowerCase();
  const lookup = () => db.select().from(accounts).where(eq(accounts.email, address)).limit(1);
  let [account] = await lookup();
  // Existing accounts authenticate independently of deployment bootstrap configuration.
  if (!account) {
    await ensureDevAccounts();
    [account] = await lookup();
  }
  if (!account || accountSurface(account.role) !== role || (account.blockedUntil && account.blockedUntil > new Date()))
    return null;
  if (account.role === "operator" && !activeOperator((await readWorkspace()).data, account)) return null;
  if (!(await verifyPassword(password, account.passwordHash))) {
    await db
      .update(accounts)
      .set({
        attempts: sql`CASE WHEN ${accounts.attempts} >= 4 THEN 0 ELSE ${accounts.attempts} + 1 END`,
        blockedUntil: sql`CASE WHEN ${accounts.attempts} >= 4 THEN ${Date.now() + 900000} ELSE NULL END`,
      })
      .where(
        and(
          eq(accounts.id, account.id),
          eq(accounts.passwordHash, account.passwordHash),
          sql`(${accounts.blockedUntil} IS NULL OR ${accounts.blockedUntil} <= ${Date.now()})`,
        ),
      );
    return null;
  }
  const upgraded =
    isLegacyPasswordHash(account.passwordHash) && password.length >= 12
      ? await hashPassword(password)
      : account.passwordHash;
  const reset = await db
    .update(accounts)
    .set({ attempts: 0, blockedUntil: null, passwordHash: upgraded })
    .where(
      and(
        eq(accounts.id, account.id),
        eq(accounts.passwordHash, account.passwordHash),
        sql`(${accounts.blockedUntil} IS NULL OR ${accounts.blockedUntil} <= ${Date.now()})`,
      ),
    )
    .returning({ id: accounts.id });
  if (!reset.length) return null;
  const token = randomBytes(32).toString("hex");
  // A concurrent password reset must not permit issuance of a session using the previous password.
  const inserted = await db.run(sql`INSERT INTO ${sessions} (token_hash, account_id, expires)
    SELECT ${digest(token)}, ${accounts.id}, ${Date.now() + 8 * 3600000} FROM ${accounts}
    WHERE ${accounts.id}=${account.id} AND ${accounts.passwordHash}=${upgraded}
    AND (${accounts.blockedUntil} IS NULL OR ${accounts.blockedUntil} <= ${Date.now()})`);
  if (!inserted.meta.changes) return null;
  return { token, mustChange: account.mustChange };
}
export async function sessionIdentity(token?: string): Promise<Identity | null> {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const [row] = await getDb()
    .select({ id: accounts.id, email: accounts.email, role: accounts.role, mustChange: accounts.mustChange })
    .from(sessions)
    .innerJoin(accounts, eq(accounts.id, sessions.accountId))
    .where(and(eq(sessions.tokenHash, digest(token)), gt(sessions.expires, new Date())))
    .limit(1);
  if (row?.role === "operator" && !activeOperator((await readWorkspace()).data, row)) return null;
  return row ?? null;
}
export async function revoke(token?: string) {
  if (token)
    await getDb()
      .delete(sessions)
      .where(eq(sessions.tokenHash, digest(token)));
}
export async function changePassword(user: Identity, password: string) {
  const db = getDb();
  const [account] = await db.select().from(accounts).where(eq(accounts.id, user.id)).limit(1);
  if (!account || !account.mustChange || (await verifyPassword(password, account.passwordHash)))
    throw new Error("Установите новый пароль");
  const [changed] = await db.batch([
    db
      .update(accounts)
      .set({ passwordHash: await hashPassword(password), mustChange: false })
      .where(
        and(eq(accounts.id, user.id), eq(accounts.mustChange, true), eq(accounts.passwordHash, account.passwordHash)),
      )
      .returning({ id: accounts.id }),
    db.delete(sessions).where(eq(sessions.accountId, user.id)),
  ]);
  if (changed.length !== 1) throw new Error("Пароль уже изменён");
}
