"use client";
import { useEffect, useState } from "react";
import type { Config } from "../../../packages/contracts/crm";
import { Button, Card, Field } from "../../../packages/ui";

type Account = { employeeId: string; email: string; mustChange: boolean };
type Credential = { employeeId: string; email: string; temporaryPassword: string };
export function OperatorAccounts({ people }: { people: Config["people"] }) {
  const [accounts, setAccounts] = useState<Account[]>([]),
    [selected, select] = useState(""),
    [email, setEmail] = useState(""),
    [credential, setCredential] = useState<Credential | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    void fetch("/api/operator-accounts", { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error("Не удалось загрузить учётные записи");
        return (await r.json()) as { accounts: Account[] };
      })
      .then((v) => {
        if (live) setAccounts(v.accounts);
      })
      .catch((e) => {
        if (live) setError(e instanceof Error ? e.message : "Ошибка");
      });
    return () => {
      live = false;
    };
  }, []);
  const person = people.find((p) => p.id === selected),
    existing = accounts.find((a) => a.employeeId === selected);
  async function issue() {
    if (!person?.active || !email.trim()) return;
    if (existing && !window.confirm("Сбросить пароль и завершить все сессии сотрудника?")) return;
    setBusy(true);
    setError("");
    setCredential(null);
    try {
      const r = await fetch("/api/operator-accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeId: person.id, email, mode: existing ? "reset" : "create" }),
      });
      const data = (await r.json()) as Credential & { error?: string };
      if (!r.ok || !data.temporaryPassword) throw new Error(data.error || "Не удалось создать пароль");
      setCredential(data);
      setAccounts((old) => [
        { employeeId: data.employeeId, email: data.email, mustChange: true },
        ...old.filter((a) => a.employeeId !== data.employeeId),
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card title="Учётные записи операторов">
      <p className="small muted">
        Создайте и сохраните сотрудника, затем выдайте ему временный пароль. Вход — через главную админку; при первом
        входе обязательна смена пароля. Отключённый сотрудник теряет доступ.
      </p>
      <div className="stack">
        <Field label="Сотрудник">
          <select
            value={selected}
            onChange={(e) => {
              const id = e.target.value;
              select(id);
              setEmail(accounts.find((a) => a.employeeId === id)?.email || "");
              setCredential(null);
            }}
          >
            <option value="">Выберите сотрудника</option>
            {people
              .filter((p) => p.id !== "me")
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {!p.active ? " · отключён" : ""}
                  {accounts.some((a) => a.employeeId === p.id) ? " · есть вход" : ""}
                </option>
              ))}
          </select>
        </Field>
        {person && (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              void issue();
            }}
          >
            <Field label="Email для входа">
              <input type="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Button type="submit" disabled={busy || !person.active}>
              {existing ? "Сбросить пароль" : "Создать учётную запись"}
            </Button>
          </form>
        )}
        {credential && (
          <div className="notice" role="status">
            <strong>Временный пароль (показан один раз)</strong>
            <p>{credential.email}</p>
            <input aria-label="Временный пароль" readOnly value={credential.temporaryPassword} />
            <Button variant="secondary" onClick={() => setCredential(null)}>
              Скрыть
            </Button>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </Card>
  );
}
