export type Surface = "website" | "customer-portal" | "admin-portal" | "service-portal" | "core-api";

export function surfaceForPath(path: string): Surface {
  const hasPrefix = (root: string) => path === root || path.startsWith(root + "/");
  if (hasPrefix("/api")) return "core-api";
  if (hasPrefix("/lk")) return "customer-portal";
  if (hasPrefix("/admin")) return "admin-portal";
  if (hasPrefix("/service")) return "service-portal";
  return "website";
}

export function acceptsPath(surface: string | undefined, path: string): boolean {
  if (!surface) return true; // Local, combined development process.
  if (path === "/healthz") return true;
  if (path.startsWith("/_next/") || path.startsWith("/store/")) return surface !== "core-api";
  return surfaceForPath(path) === surface;
}
