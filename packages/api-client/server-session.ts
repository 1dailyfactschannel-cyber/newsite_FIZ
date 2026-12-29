import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Identity, Role } from "../contracts/identity";

/** Frontend SSR authenticates through HTTP, never via PostgreSQL. */
export async function getSessionUser(): Promise<Identity | null> {
  const token = (await cookies()).get("pc_session")?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const base = process.env.CORE_API_INTERNAL_URL || `http://127.0.0.1:${process.env.PORT || 3000}`;
  const response = await fetch(new URL("/api/auth/session", base), {
    headers: { cookie: "pc_session=" + token },
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error("Identity service unavailable");
  return await response.json() as Identity;
}
export async function requireRole(role: Role) {
  const user = await getSessionUser();
  if (!user || user.role !== role) redirect("/login?role=" + role);
  if (user.mustChange) redirect("/login/change?role=" + role);
  return user;
}
