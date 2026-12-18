import { readWorkspace, saveWorkspace, newWorkspace } from "@/apps/core-api/infrastructure/repository";
import { applyCommand } from "@/apps/core-api/application/commands";
import { catalog } from "@/apps/core-api/application/catalog";
import { commandSchema } from "@/apps/core-api/presentation/validation";
import { fiscalReminderDue } from "@/apps/core-api/domain/customer-finance";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { workspaceId } from "@/app/workspace";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
const error = (message: string, status: number) =>
  Response.json({ error: message }, { status, headers });

export async function GET(req: Request) {
  const url = new URL(req.url);
  const isSite = url.searchParams.get("surface") === "website";
  const user = await workspaceId();
  if (!user && !isSite) return (await getChatGPTUser()) ? error("Требуется дополнительный пароль", 423) : error("Требуется вход", 401);
  try {
    const data = user ? (await readWorkspace(user)).data : newWorkspace();
    return Response.json({
      data: isSite ? catalog(data) : {...data, fiscalReminderIds:data.orders.filter(o=>fiscalReminderDue(o)).map(o=>o.id)},
      signedIn: !!user,
    }, { headers });
  } catch {
    return error("Не удалось загрузить данные. Попробуйте ещё раз.", 500);
  }
}

export async function POST(req: Request) {
  const user = await workspaceId();
  if (!user) return (await getChatGPTUser()) ? error("Требуется дополнительный пароль", 423) : error("Требуется вход", 401);
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin)
    return error("Недопустимый источник", 403);
  const input = commandSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) return error("Проверьте обязательные поля и формат данных.", 400);
  try {
    const { data, version } = await readWorkspace(user);
    const result = applyCommand(data, input.data);
    await saveWorkspace(user, version, data);
    return Response.json(result, { headers });
  } catch (e) {
    return error(e instanceof Error && /^[А-ЯЁ]/.test(e.message) ? e.message : "Не удалось сохранить данные", 400);
  }
}
