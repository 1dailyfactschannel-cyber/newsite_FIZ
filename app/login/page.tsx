import Link from "next/link";
import { home, safeNext, type Role } from "@/apps/core-api/infrastructure/auth";
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; next?: string; error?: string }>;
}) {
  const p = await searchParams;
  const role: Role = p.role === "admin" || p.role === "service" ? p.role : "customer";
  const title = role === "admin" ? "Главная админка" : role === "service" ? "Сервисный портал" : "Личный кабинет";
  return (
    <main style={{ maxWidth: 420, margin: "10vh auto", padding: 24 }}>
      <h1>{title}</h1>
      <p>Dev-стенд. Используйте только тестовые данные, не вводите реальные персональные сведения.</p>
      <form action="/api/auth/login" method="post" className="card stack">
        <input type="hidden" name="role" value={role} />
        <input type="hidden" name="next" value={safeNext(role, p.next || home(role))} />
        <label>
          Email
          <input type="email" name="email" autoComplete="username" required maxLength={254} />
        </label>
        <label>
          Пароль
          <input type="password" name="password" autoComplete="current-password" required maxLength={128} />
        </label>
        {p.error && (
          <p role="alert">
            {p.error === "2"
              ? "Вход временно недоступен. Попробуйте позже."
              : "Неверные данные или вход временно заблокирован."}
          </p>
        )}
        <button className="btn primary" type="submit">
          Войти
        </button>
        <Link href="/">На сайт</Link>
      </form>
    </main>
  );
}
