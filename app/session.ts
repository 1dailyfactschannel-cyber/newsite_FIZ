import { cookies } from "next/headers";
import { sessionCookie, sessionIdentity } from "@/apps/core-api/infrastructure/auth";
import { passwordUnlocked } from "@/apps/core-api/infrastructure/password";
export async function getSessionUser() {
  return sessionIdentity((await cookies()).get(sessionCookie)?.value);
}
export async function unlockedUser() {
  const user = await getSessionUser();
  if (!user || user.mustChange || !await passwordUnlocked(user.id, (await cookies()).get("pc_unlock")?.value)) return null;
  return user;
}
