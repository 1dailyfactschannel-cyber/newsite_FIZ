import { hashPassword, verifyPassword } from "./dev-password";
import { and, eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { metadata } from "../../../db/schema";
const key = (user: string) => "password-v1:" + user;
const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
async function digest(value: string) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));
}
type State = { salt: string; hash: string; session: string; expires: number; attempts: number; blockedUntil: number };
async function read(user: string): Promise<State | null> {
  const [r] = await getDb()
    .select()
    .from(metadata)
    .where(eq(metadata.id, key(user)))
    .limit(1);
  return r ? (JSON.parse(r.value) as State) : null;
}
async function write(user: string, state: State, previous?: State) {
  const db = getDb();
  const value = JSON.stringify(state);
  const result = previous
    ? await db
        .update(metadata)
        .set({ value })
        .where(and(eq(metadata.id, key(user)), eq(metadata.value, JSON.stringify(previous))))
        .returning()
    : await db
        .insert(metadata)
        .values({ id: key(user), value })
        .onConflictDoNothing()
        .returning();
  return result.length === 1;
}
export async function passwordEnabled(user: string) {
  return !!(await read(user));
}
export async function passwordUnlocked(user: string, primary: string, token?: string) {
  const s = await read(user);
  return !s || (!!token && s.expires > Date.now() && s.session === (await digest(primary + ":" + token)));
}
async function issue(user: string, primary: string, s: State, previous?: State) {
  const token = random();
  if (
    !(await write(
      user,
      {
        ...s,
        session: await digest(primary + ":" + token),
        expires: Date.now() + 8 * 3600000,
        attempts: 0,
        blockedUntil: 0,
      },
      previous,
    ))
  )
    throw new Error("Настройки изменились. Повторите попытку");
  return token;
}
export async function enablePassword(user: string, primary: string, password: string) {
  if (await read(user)) throw new Error("Пароль уже установлен");
  return issue(user, primary, {
    salt: "",
    hash: await hashPassword(password),
    session: "",
    expires: 0,
    attempts: 0,
    blockedUntil: 0,
  });
}
export async function unlockPassword(user: string, primary: string, password: string) {
  const initial = await read(user);
  if (!initial) throw new Error("Пароль не установлен");
  if (initial.blockedUntil > Date.now()) throw new Error("Повторите через 15 минут");
  const valid = await verifyPassword(password, initial.salt ? initial.salt + ":" + initial.hash : initial.hash);
  if (valid) {
    const current =
      initial.salt && password.length >= 12 ? { ...initial, salt: "", hash: await hashPassword(password) } : initial;
    return issue(user, primary, current, initial);
  }
  for (let i = 0; i < 10; i++) {
    const s = await read(user);
    if (!s || s.hash !== initial.hash || s.blockedUntil > Date.now()) break;
    const attempts = s.attempts + 1;
    if (
      await write(
        user,
        { ...s, attempts: attempts >= 5 ? 0 : attempts, blockedUntil: attempts >= 5 ? Date.now() + 900000 : 0 },
        s,
      )
    )
      break;
  }
  throw new Error("Неверный пароль");
}
export async function disablePassword(user: string, primary: string, password: string) {
  const token = await unlockPassword(user, primary, password);
  const state = await read(user);
  if (!state || state.session !== (await digest(primary + ":" + token))) throw new Error("Настройки изменились");
  await getDb()
    .delete(metadata)
    .where(and(eq(metadata.id, key(user)), eq(metadata.value, JSON.stringify(state))));
}
