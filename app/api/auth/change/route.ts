import { sameOrigin } from "@/app/request-origin";
import { cookies } from "next/headers";
import { getSessionUser } from "@/app/session";
import { changePassword, safeNext, sessionCookie } from "@/apps/core-api/infrastructure/auth";
export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response("Forbidden", { status: 403 });
  const user = await getSessionUser();
  if (!user?.mustChange) return new Response("Unauthorized", {status:401});
  const f = await req.formData(), password = String(f.get("password") || "");
  const next = safeNext(user.role, String(f.get("next") || ""));
  if (password !== f.get("repeat") || password.length < 12 || password.length > 128) return new Response(null,{status:303,headers:{Location:"/login/change?error=1&next="+encodeURIComponent(next)}});
  try { await changePassword(user, password); } catch { return new Response(null,{status:303,headers:{Location:"/login/change?error=1&next="+encodeURIComponent(next)}}); }
  (await cookies()).delete(sessionCookie);
  return new Response(null, {status:303,headers:{Location:"/login?role="+user.role+"&next="+encodeURIComponent(next)}});
}
