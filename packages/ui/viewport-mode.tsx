"use client";
import { useEffect, useSyncExternalStore } from "react";
import { Monitor, Smartphone } from "lucide-react";
import { nativeLayout, resolveLayout, VIEWPORT_CONTENT, type LayoutMode } from "./viewport-policy";

const STORAGE_KEY = "poscore:layout";
const CHANGE_EVENT = "poscore:layout-change";
let transientPreference: string | null = null;

function readPreference(): string | null {
  try {
    return sessionStorage.getItem(STORAGE_KEY) ?? transientPreference;
  } catch {
    return transientPreference;
  }
}
function getMode(): LayoutMode | "hidden" {
  if (!navigator.maxTouchPoints && !window.matchMedia("(pointer: coarse)").matches) return "hidden";
  return resolveLayout(navigator.userAgent, readPreference());
}
function subscribe(listener: () => void) {
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener("pageshow", listener);
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener("pageshow", listener);
  };
}
function serverMode(): "hidden" {
  return "hidden";
}

function applyViewport(mode: LayoutMode) {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (meta && meta.content !== VIEWPORT_CONTENT[mode]) meta.content = VIEWPORT_CONTENT[mode];
  document.documentElement.dataset.viewportMode = mode;
}
function chooseMode(mode: LayoutMode) {
  transientPreference = nativeLayout(navigator.userAgent) + ":" + mode;
  try {
    sessionStorage.setItem(STORAGE_KEY, transientPreference);
  } catch {
    /* browser storage is optional */
  }
  applyViewport(mode);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function ViewportMode() {
  const mode = useSyncExternalStore(subscribe, getMode, serverMode);
  useEffect(() => {
    if (mode !== "hidden") applyViewport(mode);
    const onPageShow = () => {
      const current = getMode();
      if (current !== "hidden") applyViewport(current);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [mode]);
  if (mode === "hidden") return null;
  const desktop = mode === "desktop";
  const label = desktop ? "Мобильная версия" : "Версия ПК";
  return (
    <button
      className="viewport-toggle"
      type="button"
      aria-label={label}
      title={label}
      onClick={() => chooseMode(desktop ? "mobile" : "desktop")}
    >
      {desktop ? <Smartphone size={14} aria-hidden="true" /> : <Monitor size={14} aria-hidden="true" />}
      <span>{label}</span>
    </button>
  );
}
