import { securityEvent } from "@/apps/core-api/infrastructure/security-events";
import { sameOrigin, secureCookie } from "@/app/request-origin";
import { getRoleSession } from "@/app/session";
import { requestRole } from "@/app/request-role";
import { unlockCookieFor, legacyUnlockCookie } from "@/packages/contracts/identity";
import { cookies } from "next/headers";
import {
  passwordEnabled,
  passwordUnlocked,
  enablePassword,
  unlockPassword,
  disablePassword,
} from "@/apps/core-api/infrastructure/password";
const h = { "Cache-Control": "private, no-store" };
export async function GET(req: Request) {
  const selected = await getRoleSession(requestRole(req));
  const u = selected?.user;
  if (!selected || !u || u.mustChange) return Response.json({ error: "Требуется вход" }, { status: 401, headers: h });
  return Response.json(
    { enabled: await passwordEnabled(u.id), unlocked: await passwordUnlocked(u.id, selected.token, selected.unlock) },
    { headers: h },
  );
}
export async function POST(req: Request) {
  const role = requestRole(req);
  const selected = await getRoleSession(role);
  const u = selected?.user;
  if (!selected || !u || u.mustChange) return Response.json({ error: "Требуется вход" }, { status: 401, headers: h });
  if (!sameOrigin(req)) return new Response("Forbidden", { status: 403 });
  const body = (await req.json().catch(() => null)) as { password?: unknown; action?: unknown } | null;
  if (
    !body ||
    typeof body.password !== "string" ||
    body.password.length > 128 ||
    typeof body.action !== "string" ||
    !["enable", "unlock", "disable"].includes(body.action)
  )
    return Response.json({ error: "Проверьте пароль" }, { status: 400, headers: h });
  try {
    const jar = await cookies();
    const cookie = selected?.legacy ? legacyUnlockCookie : unlockCookieFor(role);
    if (body.action === "disable") {
      if (!(await passwordUnlocked(u.id, selected.token, jar.get(cookie)?.value)))
        throw new Error("Сначала разблокируйте кабинет");
      await disablePassword(u.id, selected.token, body.password);
      jar.delete(cookie);
      return Response.json({ ok: true }, { headers: h });
    }
    if (body.action === "enable" && body.password.length < 12) throw new Error("Минимум 12 символов");
    const token =
      body.action === "enable"
        ? await enablePassword(u.id, selected.token, body.password)
        : await unlockPassword(u.id, selected.token, body.password);
    securityEvent("password.unlock.accepted");
    jar.set(cookie, token, {
      httpOnly: true,
      secure: secureCookie(req),
      sameSite: "strict",
      path: "/",
      maxAge: 8 * 3600,
    });
    return Response.json({ ok: true }, { headers: h });
  } catch (e) {
    securityEvent("password.unlock.rejected");
    return Response.json(
      { error: e instanceof Error && /^[А-ЯЁ]/.test(e.message) ? e.message : "Не удалось выполнить операцию" },
      { status: 400, headers: h },
    );
  }
}
