export type Surface = "website" | "customer-portal" | "admin-portal" | "service-portal" | "core-api";

export function surfaceForPath(path: string): Surface {
  const hasPrefix = (root: string) => path === root || path.startsWith(root + "/");
  if (hasPrefix("/api")) return "core-api";
  if (hasPrefix("/lk")) return "customer-portal";
  if (hasPrefix("/admin")) return "admin-portal";
  if (hasPrefix("/service")) return "service-portal";
  return "website";
}
