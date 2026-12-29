import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionIdentity, home, type Role } from "@/apps/core-api/infrastructure/auth";
import { passwordUnlocked } from "@/apps/core-api/infrastructure/password";
import { selectRoleSession } from "./session-selection";
export async function getRoleSession(role: Role) {
  const jar = await cookies();
  return selectRoleSession(role, (name) => jar.get(name)?.value, sessionIdentity);
}
export async function getSessionUser(role: Role) {
  return (await getRoleSession(role))?.user ?? null;
}
export async function requireRole(role: Role) {
  const user = await getSessionUser(role);
  if (!user) redirect("/login?role=" + role);
  if (user.mustChange) redirect("/login/change?role=" + role);
  return user;
}
export async function unlockedUser(role: Role) {
  const selected = await getRoleSession(role);
  if (
    !selected ||
    selected.user.mustChange ||
    !(await passwordUnlocked(selected.user.id, selected.token, selected.unlock))
  )
    return null;
  return selected.user;
}
export { home };
