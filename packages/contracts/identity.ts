export type Role = "admin" | "customer" | "service";
// Authentication role is distinct from the portal surface. Operators use the CRM surface.
export type AccountRole = Role | "operator";
export type Identity = { id: string; email: string; role: AccountRole; mustChange: boolean };
export const accountSurface = (role: AccountRole): Role => (role === "operator" ? "admin" : role);
export const operatorAccountId = (employeeId: string) => "operator:" + employeeId;
export function operatorEmployeeId(account: Identity): string | undefined {
  if (account.role !== "operator" || !/^operator:[a-zA-Z0-9_-]{1,60}$/.test(account.id)) return undefined;
  const id = account.id.slice("operator:".length);
  return id === "me" ? undefined : id;
}
export type Surface = Role | "website";
export function parseRole(value: unknown): Role | undefined {
  return value === "admin" || value === "customer" || value === "service" ? value : undefined;
}
export function roleForPath(path: string): Role {
  return /^\/admin(?:\/|$)/.test(path) ? "admin" : /^\/service(?:\/|$)/.test(path) ? "service" : "customer";
}
export const roleForSurface = (surface: Surface): Role => (surface === "website" ? "customer" : surface);
export const sessionCookieFor = (role: Role) => "pc_session_" + role;
export const unlockCookieFor = (role: Role) => "pc_unlock_" + role;
export const legacySessionCookie = "pc_session";
export const legacyUnlockCookie = "pc_unlock";
