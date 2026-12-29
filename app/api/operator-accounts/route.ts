import { z } from "zod";
import { sameOrigin } from "@/app/request-origin";
import { unlockedUser } from "@/app/session";
import { readWorkspace } from "@/apps/core-api/infrastructure/repository";
import { listOperatorAccounts, issueOperatorCredential } from "@/apps/core-api/infrastructure/operator-accounts";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
const input = z.strictObject({
  employeeId: z.string().regex(/^[a-zA-Z0-9_-]{1,60}$/),
  email: z.string().trim().email().max(254),
  mode: z.enum(["create", "reset"]),
});
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });
export async function GET() {
  const actor = await unlockedUser("admin");
  if (actor?.role !== "admin") return reply({ error: "Недостаточно прав" }, 403);
  return reply({ accounts: await listOperatorAccounts() });
}
export async function POST(req: Request) {
  if (!sameOrigin(req)) return reply({ error: "Недопустимый источник" }, 403);
  const actor = await unlockedUser("admin");
  if (actor?.role !== "admin") return reply({ error: "Недостаточно прав" }, 403);
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return reply({ error: "Проверьте сотрудника и email" }, 400);
  try {
    const { data } = await readWorkspace(),
      { employeeId, email, mode } = parsed.data;
    return reply(await issueOperatorCredential(data, employeeId, email, mode));
  } catch (e) {
    return reply(
      { error: e instanceof Error && /^[А-ЯЁ]/.test(e.message) ? e.message : "Не удалось сохранить учётную запись" },
      400,
    );
  }
}
