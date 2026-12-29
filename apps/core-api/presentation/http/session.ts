import { sessionCookie, sessionIdentity } from "../../infrastructure/auth";
import { passwordUnlocked } from "../../infrastructure/password";
import { readCookie } from "./cookies";
export function getSessionUser(request: Request) {
  return sessionIdentity(readCookie(request, sessionCookie));
}
export async function unlockedUser(request: Request) {
  const user = await getSessionUser(request);
  if (!user || user.mustChange || !await passwordUnlocked(user.id, readCookie(request,"pc_unlock"))) return null;
  return user;
}
