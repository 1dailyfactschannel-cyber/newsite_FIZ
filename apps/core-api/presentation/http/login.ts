import { sameOrigin, secureCookie } from "./request-origin";
import { allowLogin } from "@/apps/core-api/infrastructure/rate-limit";
import { setCookie } from "./cookies";
import { authenticate, sessionCookie, safeNext, type Role } from "@/apps/core-api/infrastructure/auth";
export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response("Forbidden", { status: 403 });
  try {
    if (!await allowLogin(req.headers.get("x-forwarded-for") || "local")) return new Response("Too many requests", {status:429});
  } catch { return new Response("Login temporarily unavailable", {status:503}); }
  const form = await req.formData();
  const email = String(form.get("email") || ""), password = String(form.get("password") || ""), role = String(form.get("role")) as Role;
  if (!["admin", "customer", "service"].includes(role)) return new Response("Invalid role", {status:400});
  const next = safeNext(role, String(form.get("next") || ""));
  const result = await authenticate(email, password, role);
  const target = result ? (result.mustChange ? "/login/change?role=" + role + "&next=" + encodeURIComponent(next) : next) : "/login?role=" + role + "&error=1&next=" + encodeURIComponent(next);
  const response = new Response(null, { status: 303, headers: { Location: target, "Cache-Control":"no-store" } });
  if (result) setCookie(response, sessionCookie, result.token, secureCookie(req), "Lax");
  return response;
}
