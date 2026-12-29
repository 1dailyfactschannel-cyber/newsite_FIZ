import { sameOrigin } from "@/app/request-origin";
import { cookies } from "next/headers";
import { revoke, sessionCookie } from "@/apps/core-api/infrastructure/auth";
export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response("Forbidden", { status: 403 });
  const jar = await cookies();
  await revoke(jar.get(sessionCookie)?.value);
  jar.delete(sessionCookie); jar.delete("pc_unlock");
  return new Response(null, { status: 303, headers: { Location: "/" } });
}
