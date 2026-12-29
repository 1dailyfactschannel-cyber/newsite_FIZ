import { securityEvent } from "@/apps/core-api/infrastructure/security-events";
import { requestRole } from "@/app/request-role";
import { sameOrigin } from "@/app/request-origin";
import { unlockedUser } from "@/app/session";
import { readWorkspace } from "@/apps/core-api/infrastructure/repository";
import { activeOperator } from "@/apps/core-api/domain/operator-access";
import { accessForEmployee } from "@/packages/contracts/operator-access";
import { getCRM } from "@/packages/contracts/crm-view";
import { maxMediaBytes, validMedia } from "@/apps/core-api/domain/media-validation";
import { storeMedia } from "@/apps/core-api/infrastructure/dev-files";
export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response("Forbidden", { status: 403 });
  const u = await unlockedUser(requestRole(req));
  if (!u) return new Response("Unauthorized", { status: 401 });
  if (u.role === "operator") {
    const { data } = await readWorkspace(),
      employee = activeOperator(data, u);
    const actions = employee ? accessForEmployee(getCRM(data).config, employee).actions : [];
    if (!actions.includes("finalDocument")) return new Response("Forbidden", { status: 403 });
  }
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const purpose = form?.get("purpose") ?? "private";
  if (purpose !== "private" && purpose !== "publication") return new Response("Invalid purpose", { status: 400 });
  if (purpose === "publication" && u.role !== "admin") return new Response("Forbidden", { status: 403 });
  if (!(file instanceof File) || file.size > maxMediaBytes)
    return Response.json({ error: "Допустимы JPG, PNG, WebP, GIF, PDF до 5 МБ и DOCX до 2 МБ" }, { status: 400 });
  if (purpose === "publication" && !file.type.startsWith("image/"))
    return new Response("Invalid publication file", { status: 400 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!validMedia(bytes, file.type)) {
    securityEvent("media.rejected");
    return Response.json({ error: "Формат содержимого не соответствует типу файла" }, { status: 400 });
  }
  try {
    const id = await storeMedia(bytes, file.type, u.id, purpose);
    return Response.json({ url: "/api/media/" + id });
  } catch {
    return Response.json({ error: "Хранилище недоступно или исчерпана квота" }, { status: 507 });
  }
}
