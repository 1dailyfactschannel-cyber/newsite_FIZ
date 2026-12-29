"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Command, Snapshot } from "../contracts";
import { roleForPath, type Surface } from "../contracts/identity";
const currentSurface = (): Surface =>
  typeof window === "undefined" ? "customer" : roleForPath(window.location.pathname);
type Result = { data: Snapshot; signedIn: boolean };
class SignInRequired extends Error {}
class PasswordRequired extends Error {}

async function json<T>(r: Response): Promise<T> {
  if (r.status === 423) throw new PasswordRequired("Требуется дополнительный пароль");
  if (r.status === 401) throw new SignInRequired("Требуется вход");
  if (!r.headers.get("content-type")?.includes("application/json"))
    throw new Error("Сервер не ответил. Повторите попытку.");
  const value = (await r.json()) as T & { error?: string };
  if (!r.ok) throw new Error(value.error || "Ошибка сервера");
  return value;
}
export async function loadSnapshot(surface: Surface = currentSurface()) {
  return json<Result>(await fetch("/api/core?surface=" + surface, { cache: "no-store" }));
}
export async function command(c: Command, surface: Surface = currentSurface()) {
  return json<{ id: string }>(
    await fetch("/api/core?surface=" + surface, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(c),
    }),
  );
}
export async function upload(
  file: File,
  surface: Surface = currentSurface(),
  purpose: "private" | "publication" = "private",
) {
  const body = new FormData();
  body.append("file", file);
  body.append("purpose", purpose);
  return json<{ url: string }>(await fetch("/api/media?surface=" + surface, { method: "POST", body }));
}
export function useCore(surface: Surface = currentSurface()) {
  const [data, setData] = useState<Snapshot | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [locked, setLocked] = useState(false),
    [signedIn, setSignedIn] = useState<boolean | null>(null),
    [notice, setNotice] = useState("");
  const request = useRef(0);
  const dismissFeedback = useCallback(() => {
    setError("");
    setNotice("");
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(timeout);
  }, [notice]);
  useEffect(() => {
    if (!error || !data) return;
    const timeout = setTimeout(() => setError(""), 8000);
    return () => clearTimeout(timeout);
  }, [error, data]);

  const handleError = useCallback((e: unknown) => {
    if (e instanceof PasswordRequired) {
      setLocked(true);
      setData(null);
      setSignedIn(true);
      setError("");
    } else if (e instanceof SignInRequired) {
      setLocked(false);
      setSignedIn(false);
      setData(null);
      setError("");
    } else {
      setError(e instanceof Error ? e.message : "Ошибка соединения");
    }
    setNotice("");
  }, []);

  const load = useCallback(
    (notice = "") => {
      const current = ++request.current;
      return loadSnapshot(surface).then(
        (result) => {
          if (current !== request.current) return;
          setLocked(false);
          setData(result.data);
          setSignedIn(result.signedIn);
          setError("");
          setNotice(notice);
        },
        (e: unknown) => {
          if (current === request.current) {
            if (surface === "website") setData(null);
            handleError(e);
          }
        },
      );
    },
    [surface, handleError],
  );
  useEffect(() => {
    void load();
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) void load();
    };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, [load]);

  // The storefront and customer checkout use the same uncached catalog.
  // Refresh open catalog views without resetting the chosen configuration.
  useEffect(() => {
    if (surface !== "website" || busy) return;
    const update = () => {
      if (!document.hidden) void load();
    };
    const timer = window.setInterval(update, 10000);
    window.addEventListener("focus", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [surface, busy, load]);

  async function mutate(c: Command, onError?: (message: string) => void) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const r = await command(c, surface);
      await load("Изменения сохранены");
      return r;
    } catch (e) {
      onError?.(e instanceof Error ? e.message : "Ошибка соединения");
      handleError(e);
      return null;
    } finally {
      setBusy(false);
    }
  }
  return {
    data,
    locked,
    signedIn,
    error,
    busy,
    notice,
    dismissFeedback,
    sync: load,
    refresh: () => load("Данные обновлены"),
    mutate,
  };
}
export type Core = Omit<ReturnType<typeof useCore>, "sync" | "dismissFeedback"> & { dismissFeedback?: () => void };
