import {
  accountSurface,
  legacySessionCookie,
  legacyUnlockCookie,
  sessionCookieFor,
  unlockCookieFor,
  type Identity,
  type Role,
} from "@/packages/contracts/identity";

type CookieReader = (name: string) => string | undefined;
export async function selectRoleSession(
  role: Role,
  read: CookieReader,
  lookup: (token?: string) => Promise<Identity | null>,
) {
  const scoped = read(sessionCookieFor(role));
  const token = scoped ?? read(legacySessionCookie);
  const user = token ? await lookup(token) : null;
  if (!user || accountSurface(user.role) !== role) return null;
  const legacy = !scoped;
  return { user, token: token!, legacy, unlock: read(legacy ? legacyUnlockCookie : unlockCookieFor(role)) };
}
