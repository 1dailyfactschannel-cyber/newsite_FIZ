import { redirect } from "next/navigation";
import { getSessionUser } from "@/app/session";
import { parseRole } from "@/packages/contracts/identity";
import { safeNext, home } from "@/apps/core-api/infrastructure/auth";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; next?: string; error?: string }>;
}) {
  const p = await searchParams;
  const role = parseRole(p.role) ?? "customer";
  const user = await getSessionUser(role);
  if (!user) redirect("/login?role=" + role);
  if (!user.mustChange) redirect(home(role));
  return (
    <main style={{ maxWidth: 420, margin: "10vh auto", padding: 24 }}>
      <h1>Установите новый пароль</h1>
      <form className="card stack" action="/api/auth/change" method="post">
        <input type="hidden" name="role" value={role} />
        <input type="hidden" name="next" value={safeNext(role, p.next || home(role))} />
        <label>
          Новый пароль
          <input type="password" minLength={12} maxLength={128} name="password" autoComplete="new-password" required />
        </label>
        <label>
          Повторите пароль
          <input type="password" minLength={12} maxLength={128} name="repeat" autoComplete="new-password" required />
        </label>
        {p.error && <p role="alert">Укажите новый пароль длиной от 12 символов, отличный от временного.</p>}
        <button className="btn primary">Сохранить</button>
      </form>
    </main>
  );
}
