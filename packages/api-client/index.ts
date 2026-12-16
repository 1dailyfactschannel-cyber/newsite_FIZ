"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Command, Snapshot } from "../contracts";
type Surface = "website" | "portal";
type Result = { data: Snapshot; signedIn: boolean };
class SignInRequired extends Error {}

async function json<T>(r: Response): Promise<T> {
  if (r.status === 401) throw new SignInRequired("Требуется вход");
  if (!r.headers.get("content-type")?.includes("application/json"))
    throw new Error("Сервер не ответил. Повторите попытку.");
  const value = (await r.json()) as T & { error?: string };
  if (!r.ok) throw new Error(value.error || "Ошибка сервера");
  return value;
}
export async function loadSnapshot(surface: Surface = "portal") {
  return json<Result>(await fetch("/api/core?surface=" + surface, { cache: "no-store" }));
}
export async function command(c: Command) {
  return json<{ id: string }>(
    await fetch("/api/core", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(c),
    }),
  );
}
export async function upload(file: File) {
  const body = new FormData();
  body.append("file", file);
  return json<{ url: string }>(
    await fetch("/api/media", { method: "POST", body }),
  );
}
export function useCore(surface: Surface = "portal") {
  const [data, setData] = useState<Snapshot | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [signedIn, setSignedIn] = useState<boolean | null>(null),
    [notice, setNotice] = useState("");
  const request = useRef(0);

  const handleError = useCallback((e: unknown) => {
    if (e instanceof SignInRequired) {
      setSignedIn(false);
      setData(null);
      setError("");
    } else {
      setError(e instanceof Error ? e.message : "Ошибка соединения");
    }
    setNotice("");
  }, []);

  const load = useCallback((notice = "") => {
    const current = ++request.current;
    return loadSnapshot(surface).then(
      (result) => {
        if (current !== request.current) return;
        setData(result.data);
        setSignedIn(result.signedIn);
        setError("");
        setNotice(notice);
      },
      (e: unknown) => {
        if (current === request.current) handleError(e);
      },
    );
  }, [surface, handleError]);
  useEffect(() => {
    void load();
    const restore = (e: PageTransitionEvent) => { if (e.persisted) void load(); };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, [load]);

  async function mutate(c: Command) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const r = await command(c);
      await load("Изменения сохранены");
      return r;
    } catch (e) {
      handleError(e);
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { data, signedIn, error, busy, notice, refresh: () => load("Данные обновлены"), mutate };
}
export type Core = ReturnType<typeof useCore>;
