"use client";
import { useSyncExternalStore } from "react";

function subscribe(listener: () => void) {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}
function getCurrent() {
  return window.location.hash.slice(1);
}
function setSection(section: string) {
  window.location.hash = section;
  window.scrollTo({ top: 0 });
}
export function useSection(sections: Record<string, unknown>, nested = false) {
  const current = useSyncExternalStore(subscribe, getCurrent, () => "");
  const base = nested ? current.split("/")[0] : current;
  const section = Object.hasOwn(sections, base) ? current : "dashboard";
  return [section, setSection] as const;
}
