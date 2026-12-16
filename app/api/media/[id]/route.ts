import { env } from "cloudflare:workers";
import { workspaceId } from "@/app/workspace";
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await workspaceId();
  if (!user)
    return new Response("Unauthorized", { status: 401 });
  const { id } = await params;
  if (!/^[a-f0-9-]+$/.test(id))
    return new Response("Not found", { status: 404 });
  const obj = await env.BUCKET?.get(encodeURIComponent(user) + "/" + id);
  if (!obj) return new Response("Not found", { status: 404 });
  return new Response(obj.body, {
    headers: {
      "Content-Type":
        obj.httpMetadata?.contentType || "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
