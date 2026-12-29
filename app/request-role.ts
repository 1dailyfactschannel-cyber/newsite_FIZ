import { expectedOrigin } from "./request-origin";
import { parseRole, roleForPath, type Role } from "@/packages/contracts/identity";

/** The surface selects a cookie, never grants a role; the session's database role is checked separately. */
export function requestRole(req: Request): Role {
  const url = new URL(req.url);
  const surface = url.searchParams.get("surface");
  if (surface === "website") return "customer";
  const explicit = parseRole(url.searchParams.get("role")) ?? parseRole(surface);
  if (explicit) return explicit;
  // Compatibility with already-open older tabs and canonical media URLs.
  try {
    const ref = new URL(req.headers.get("referer") || "");
    if (ref.origin === (expectedOrigin(req) ?? url.origin)) return roleForPath(ref.pathname);
  } catch {}
  return "customer";
}
