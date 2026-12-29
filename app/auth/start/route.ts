import { safeNext } from "@/apps/core-api/infrastructure/auth";
export function GET(req: Request) {
  const next = new URL(req.url).searchParams.get("next") || "/";
  const role = next.startsWith("/admin") ? "admin" : next.startsWith("/service") ? "service" : "customer";
  return new Response(null, {
    status: 302,
    headers: {
      Location: "/login?role=" + role + "&next=" + encodeURIComponent(safeNext(role, next)),
      "Cache-Control": "no-store",
    },
  });
}
