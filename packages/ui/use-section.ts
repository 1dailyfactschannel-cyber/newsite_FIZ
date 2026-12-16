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
export function useSection(sections: Record<string, unknown>) {
  const current = useSyncExternalStore(subscribe, getCurrent, () => "");
  const section = Object.hasOwn(sections, current) ? current : "dashboard";
  return [section, setSection] as const;
}
