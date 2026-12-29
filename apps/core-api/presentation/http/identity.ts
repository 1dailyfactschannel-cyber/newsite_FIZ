import { getSessionUser } from "./session";
export async function GET(req: Request) {
  const user = await getSessionUser(req);
  return Response.json(user, { status: user ? 200 : 401, headers: { "Cache-Control": "private, no-store" } });
}
