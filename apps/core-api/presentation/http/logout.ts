import { sameOrigin, secureCookie } from "./request-origin";
import { readCookie, clearCookie } from "./cookies";
import { revoke, sessionCookie } from "@/apps/core-api/infrastructure/auth";
export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response("Forbidden", { status: 403 });
  await revoke(readCookie(req, sessionCookie));
  const response = new Response(null, { status: 303, headers: { Location: "/", "Cache-Control":"no-store" } });
  clearCookie(response, sessionCookie, secureCookie(req));
  clearCookie(response, "pc_unlock", secureCookie(req));
  return response;
}
