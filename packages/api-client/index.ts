"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Command, Snapshot } from "../contracts";
type Surface = "website" | "portal";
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
    [locked, setLocked] = useState(false),
    [signedIn, setSignedIn] = useState<boolean | null>(null),
    [notice, setNotice] = useState("");
  const request = useRef(0);

  const handleError = useCallback((e: unknown) => {
    if (e instanceof PasswordRequired) {setLocked(true);setData(null);setSignedIn(true);setError("");}
    else if (e instanceof SignInRequired) {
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
        setLocked(false);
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

  async function mutate(c: Command, onError?: (message:string)=>void) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const r = await command(c);
      await load("Изменения сохранены");
      return r;
    } catch (e) {
      onError?.(e instanceof Error?e.message:"Ошибка соединения");
      handleError(e);
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { data, locked, signedIn, error, busy, notice, sync:load, refresh: () => load("Данные обновлены"), mutate };
}
export type Core = Omit<ReturnType<typeof useCore>,"sync">;
