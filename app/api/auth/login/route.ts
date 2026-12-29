import { allowLoginRequest, securityEvent } from "@/apps/core-api/infrastructure/security-events";
import { sameOrigin, secureCookie } from "@/app/request-origin";
import { cookies } from "next/headers";
import {
  accountSurface,
  sessionCookieFor,
  unlockCookieFor,
  legacySessionCookie,
  legacyUnlockCookie,
} from "@/packages/contracts/identity";
import { authenticate, safeNext, sessionIdentity, revoke, type Role } from "@/apps/core-api/infrastructure/auth";
export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response("Forbidden", { status: 403 });
  const form = await req.formData().catch(() => null);
  if (!form) return new Response("Invalid form", { status: 400 });
  const email = String(form.get("email") || ""),
    password = String(form.get("password") || ""),
    role = String(form.get("role")) as Role;
  if (!["admin", "customer", "service"].includes(role)) return new Response("Invalid role", { status: 400 });
  const next = safeNext(role, String(form.get("next") || ""));
  try {
    if (!(await allowLoginRequest(req.headers.get("cf-connecting-ip")))) {
      securityEvent("login.throttled");
      return new Response("Too many requests", {
        status: 429,
        headers: { "Retry-After": "60", "Cache-Control": "no-store" },
      });
    }
    const result = await authenticate(email, password, role);
    securityEvent(result ? "login.accepted" : "login.rejected");
    const target = result
      ? result.mustChange
        ? "/login/change?role=" + role + "&next=" + encodeURIComponent(next)
        : next
      : "/login?role=" + role + "&error=1&next=" + encodeURIComponent(next);
    if (result) {
      const jar = await cookies();
      const previous = jar.get(sessionCookieFor(role))?.value;
      if (previous) await revoke(previous);
      const legacy = jar.get(legacySessionCookie)?.value;
      const legacyUser = await sessionIdentity(legacy);
      if (legacyUser && accountSurface(legacyUser.role) === role) {
        await revoke(legacy);
        jar.delete(legacySessionCookie);
        jar.delete(legacyUnlockCookie);
      }
      jar.delete(unlockCookieFor(role));
      jar.set(sessionCookieFor(role), result.token, {
        httpOnly: true,
        secure: secureCookie(req),
        sameSite: "lax",
        path: "/",
        maxAge: 28800,
      });
    }
    return new Response(null, { status: 303, headers: { Location: target, "Cache-Control": "no-store" } });
  } catch (e) {
    // Do not log email, password, bootstrap contents, SQL parameters or session tokens.
    console.error("poscore.auth.login.unavailable", { kind: e instanceof Error ? e.name : "Unknown" });
    return new Response(null, {
      status: 303,
      headers: {
        Location: "/login?role=" + role + "&error=2&next=" + encodeURIComponent(next),
        "Cache-Control": "no-store",
      },
    });
  }
}
