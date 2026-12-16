import { env } from "cloudflare:workers";
import { workspaceId } from "@/app/workspace";
export async function POST(req: Request) {
  const user = await workspaceId();
  if (!user)
    return Response.json({ error: "Требуется вход" }, { status: 401 });
  const form = await req.formData(),
    file = form.get("file");
  if (
    !(file instanceof File) ||
    file.size > 5 * 1024 * 1024 ||
    !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)
  )
    return Response.json(
      { error: "Допустимы JPG, PNG, WebP, GIF до 5 МБ" },
      { status: 400 },
    );
  if (!env.BUCKET)
    return Response.json({ error: "Хранилище недоступно" }, { status: 503 });
  const id = crypto.randomUUID();
  await env.BUCKET.put(encodeURIComponent(user) + "/" + id, file.stream(), {
    httpMetadata: { contentType: file.type },
  });
  return Response.json({ url: "/api/media/" + id });
}
