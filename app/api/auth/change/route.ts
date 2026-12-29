import { securityEvent } from "@/apps/core-api/infrastructure/security-events";
import { sameOrigin } from "@/app/request-origin";
import { cookies } from "next/headers";
import {
  parseRole,
  sessionCookieFor,
  unlockCookieFor,
  legacySessionCookie,
  legacyUnlockCookie,
} from "@/packages/contracts/identity";
import { getRoleSession } from "@/app/session";
import { changePassword, safeNext } from "@/apps/core-api/infrastructure/auth";
export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response("Forbidden", { status: 403 });
  const f = await req.formData().catch(() => null);
  if (!f) return new Response("Invalid form", { status: 400 });
  const password = String(f.get("password") || "");
  const role = parseRole(f.get("role"));
  if (!role) return new Response("Invalid role", { status: 400 });
  const selected = role && (await getRoleSession(role));
  if (!selected || !selected.user.mustChange) return new Response("Unauthorized", { status: 401 });
  const user = selected.user;
  const next = safeNext(role, String(f.get("next") || ""));
  if (password !== f.get("repeat") || password.length < 12 || password.length > 128)
    return new Response(null, {
      status: 303,
      headers: { Location: "/login/change?role=" + role + "&error=1&next=" + encodeURIComponent(next) },
    });
  try {
    await changePassword(user, password);
    securityEvent("password.changed");
  } catch {
    return new Response(null, {
      status: 303,
      headers: { Location: "/login/change?role=" + role + "&error=1&next=" + encodeURIComponent(next) },
    });
  }
  const jar = await cookies();
  jar.delete(sessionCookieFor(role));
  jar.delete(unlockCookieFor(role));
  if (selected.legacy) {
    jar.delete(legacySessionCookie);
    jar.delete(legacyUnlockCookie);
  }
  return new Response(null, {
    status: 303,
    headers: { Location: "/login?role=" + role + "&next=" + encodeURIComponent(next) },
  });
}
