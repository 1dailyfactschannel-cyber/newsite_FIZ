import { requestRole } from "@/app/request-role";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { media, accounts } from "@/db/schema";
import { unlockedUser } from "@/app/session";
import { readWorkspace } from "@/apps/core-api/infrastructure/repository";
import { project } from "@/apps/core-api/application/access";
import { readMedia } from "@/apps/core-api/infrastructure/dev-files";
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9-]+$/.test(id)) return new Response("Not found", { status: 404 });
  const u = await unlockedUser(requestRole(req)),
    { data } = await readWorkspace(),
    url = "/api/media/" + id;
  const [asset] = await getDb()
    .select({
      id: media.id,
      mime: media.mime,
      owner: media.owner,
      objectKey: media.objectKey,
      ownerRole: accounts.role,
    })
    .from(media)
    .innerJoin(accounts, eq(accounts.id, media.owner))
    .where(eq(media.id, id))
    .limit(1);
  if (!asset) return new Response("Not found", { status: 404 });
  const publicImage =
    !asset.objectKey.startsWith("dev/private/") &&
    asset.ownerRole === "admin" &&
    asset.mime.startsWith("image/") &&
    (data.articles.some((a) => a.status === "published" && (a.cover === url || a.body.includes('src="' + url + '"'))) ||
      data.catalogModels?.some((p) => p.photo === url && data.catalogAvailability?.[p.id] !== false));
  const view = u ? project(data, u) : null;
  if (
    !publicImage &&
    !(
      u &&
      (u.role === "admin" ||
        (u.role !== "operator" && u.id === asset.owner) ||
        view?.documents.some((d) => d.finalFile?.url === url || d.form?.template.docxUrl === url) ||
        view?.tickets.some((t) => t.messages?.some((m) => m.attachment === url)))
    )
  )
    return new Response("Not found", { status: 404 });
  const object = await readMedia(asset.objectKey);
  if (!object) return new Response("Not found", { status: 404 });
  return new Response(object.body, {
    headers: {
      "Content-Type": asset.mime,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": asset.mime.startsWith("image/") ? "inline" : "attachment",
    },
  });
}
