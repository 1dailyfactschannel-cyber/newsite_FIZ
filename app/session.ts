import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionCookie, sessionIdentity, home, type Role } from "@/apps/core-api/infrastructure/auth";
import { passwordUnlocked } from "@/apps/core-api/infrastructure/password";
export async function getSessionUser() {
  return sessionIdentity((await cookies()).get(sessionCookie)?.value);
}
export async function requireRole(role: Role) {
  const user = await getSessionUser();
  if (!user || user.role !== role) redirect("/login?role=" + role);
  if (user.mustChange) redirect("/login/change?role=" + role);
  return user;
}
export async function unlockedUser() {
  const user = await getSessionUser();
  if (!user || user.mustChange || !await passwordUnlocked(user.id, (await cookies()).get("pc_unlock")?.value)) return null;
  return user;
}
export { home };
