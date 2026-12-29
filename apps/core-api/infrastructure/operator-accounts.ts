import { eq, and } from "drizzle-orm";
import { getDb } from "../../../db";
import { accounts, sessions } from "../../../db/schema";
import { getCRM } from "../../../packages/contracts/crm-view";
import { operatorAccountId } from "../../../packages/contracts/identity";
import type { Snapshot } from "../../../packages/contracts";
import { randomBytes } from "node:crypto";
import { hashPassword } from "./dev-password";

export async function listOperatorAccounts() {
  const rows = await getDb()
    .select({ id: accounts.id, email: accounts.email, mustChange: accounts.mustChange })
    .from(accounts)
    .where(eq(accounts.role, "operator"));
  return rows.map((a) => ({ employeeId: a.id.slice("operator:".length), email: a.email, mustChange: a.mustChange }));
}
export async function issueOperatorCredential(
  s: Snapshot,
  employeeId: string,
  email: string,
  mode: "create" | "reset",
) {
  const employee = getCRM(s).config.people.find((p) => p.id === employeeId && p.active && p.id !== "me");
  if (!employee) throw new Error("Сохраните активного сотрудника в настройках");
  const db = getDb(),
    id = operatorAccountId(employeeId),
    normalized = email.trim().toLowerCase();
  const [existing] = await db
    .select({ id: accounts.id, role: accounts.role })
    .from(accounts)
    .where(eq(accounts.id, id));
  if (existing && existing.role !== "operator") throw new Error("Конфликт учётной записи");
  if ((mode === "create") === !!existing)
    throw new Error(existing ? "Учётная запись уже существует" : "Учётная запись не найдена");
  const [sameEmail] = await db.select({ id: accounts.id }).from(accounts).where(eq(accounts.email, normalized));
  if (sameEmail && sameEmail.id !== id) throw new Error("Этот email уже используется");
  const temporaryPassword = randomBytes(24).toString("base64url");
  const passwordHash = await hashPassword(temporaryPassword);
  if (mode === "create") {
    await db.insert(accounts).values({ id, email: normalized, role: "operator", passwordHash, mustChange: true });
  } else {
    await db.batch([
      db
        .update(accounts)
        .set({ email: normalized, passwordHash, mustChange: true, attempts: 0, blockedUntil: null })
        .where(and(eq(accounts.id, id), eq(accounts.role, "operator"))),
      db.delete(sessions).where(eq(sessions.accountId, id)),
    ]);
  }
  return { employeeId, email: normalized, temporaryPassword };
}
