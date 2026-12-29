import { requestRole } from "@/app/request-role";
import { sameOrigin } from "@/app/request-origin";
import { getSessionUser, unlockedUser } from "@/app/session";
import { AccessDenied, executeCoreCommand, getCoreState } from "@/apps/core-api/application/core-service";
import { ConflictError } from "@/apps/core-api/domain/conflict";
import { coreStore } from "@/apps/core-api/infrastructure/core-store";
import { commandSchema } from "@/apps/core-api/presentation/validation";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
const error = (message: string, status: number) => Response.json({ error: message }, { status, headers });

async function signInError(role: ReturnType<typeof requestRole>) {
  const session = await getSessionUser(role);
  return session && !session.mustChange ? error("Требуется дополнительный пароль", 423) : error("Требуется вход", 401);
}

export async function GET(req: Request) {
  const isSite = new URL(req.url).searchParams.get("surface") === "website";
  try {
    const role = requestRole(req),
      user = await unlockedUser(role);
    if (!user && !isSite) return await signInError(role);
    return Response.json(await getCoreState(coreStore, user, isSite), { headers });
  } catch {
    return error("Не удалось загрузить данные. Проверьте подключение к БД.", 500);
  }
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return error("Недопустимый источник", 403);
  const role = requestRole(req),
    user = await unlockedUser(role);
  if (!user) return await signInError(role);
  const input = commandSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) return error("Проверьте обязательные поля и формат данных.", 400);
  try {
    return Response.json(await executeCoreCommand(coreStore, user, input.data), { headers });
  } catch (e) {
    if (e instanceof ConflictError) return error(e.message, 409);
    if (e instanceof AccessDenied) return error(e.message, 403);
    return error(e instanceof Error && /^[А-ЯЁ]/.test(e.message) ? e.message : "Не удалось сохранить данные", 400);
  }
}
