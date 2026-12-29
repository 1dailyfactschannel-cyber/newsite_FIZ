export type Role = "admin" | "customer" | "service";
export type Identity = { id: string; email: string; role: Role; mustChange: boolean };

export function home(role: Role) { return role === "customer" ? "/lk" : "/" + role; }
export function safeNext(role: Role, value: string) {
  try {
    const url = new URL(value, "https://local.invalid");
    if (url.origin !== "https://local.invalid" || !value.startsWith("/") || value.startsWith("//")) return home(role);
    const valid = role === "customer" ? ["/", "/lk", "/cloud", "/catalog"].includes(url.pathname) || url.pathname.startsWith("/catalog/") : url.pathname === home(role);
    return valid ? url.pathname + url.search + url.hash : home(role);
  } catch { return home(role); }
}
