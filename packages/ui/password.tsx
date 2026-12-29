"use client";
import { useEffect, useState } from "react";
import { roleForPath } from "../contracts/identity";
const endpoint = () => "/api/password?role=" + roleForPath(window.location.pathname);
export function PasswordPanel({ locked, onSuccess }: { locked?: boolean; onSuccess: () => void }) {
  const [enabled, setEnabled] = useState(false),
    [password, setPassword] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!locked)
      fetch(endpoint(), { cache: "no-store" })
        .then((r) => (r.ok ? (r.json() as Promise<{ enabled: boolean }>) : null))
        .then((v) => {
          if (v) setEnabled(v.enabled);
        })
        .catch(() => setMessage("Не удалось проверить настройки"));
  }, [locked]);
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setMessage("");
        try {
          const r = await fetch(endpoint(), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: locked ? "unlock" : enabled ? "disable" : "enable", password }),
          });
          const v = (await r.json()) as { error?: string };
          if (!r.ok) throw new Error(v.error || "Ошибка");
          setPassword("");
          if (!locked) setEnabled(!enabled);
          onSuccess();
        } catch (e) {
          setMessage(e instanceof Error ? e.message : "Ошибка");
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        {locked ? "Дополнительный пароль" : enabled ? "Введите пароль для отключения" : "Новый пароль (от 12 символов)"}
        <input
          type="password"
          autoComplete={locked || enabled ? "current-password" : "new-password"}
          value={password}
          required
          minLength={!locked && !enabled ? 12 : undefined}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      <button className="btn primary" disabled={busy}>
        {locked ? "Разблокировать" : enabled ? "Отключить пароль" : "Включить пароль"}
      </button>
      {message && <p role="alert">{message}</p>}
    </form>
  );
}
