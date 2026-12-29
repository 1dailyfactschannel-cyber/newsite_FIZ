import { securityEvent } from "@/apps/core-api/infrastructure/security-events";
import { sameOrigin } from "@/app/request-origin";
import { cookies } from "next/headers";
import { revoke, sessionIdentity } from "@/apps/core-api/infrastructure/auth";
import { getRoleSession } from "@/app/session";
import {
  accountSurface,
  parseRole,
  sessionCookieFor,
  unlockCookieFor,
  legacySessionCookie,
  legacyUnlockCookie,
} from "@/packages/contracts/identity";
import { readWorkspace, saveWorkspace } from "@/apps/core-api/infrastructure/repository";
import { signOutOperator } from "@/apps/core-api/application/operator-signout";
import { requestRole } from "@/app/request-role";
export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response("Forbidden", { status: 403 });
  const form = await req.formData().catch(() => null);
  const role = parseRole(form?.get("role")) ?? requestRole(req);
  const jar = await cookies();
  const selected = await getRoleSession(role);
  if (selected) {
    // Revocation must still succeed if an unrelated concurrent edit prevents the line update.
    if (selected.user.role === "operator") {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const state = await readWorkspace();
          if (signOutOperator(state.data, selected.user)) await saveWorkspace(state.version, state.data);
          break;
        } catch {
          /* retry against current revision */
        }
      }
    }
    await revoke(selected.token);
    securityEvent("logout");
  }
  jar.delete(sessionCookieFor(role));
  jar.delete(unlockCookieFor(role));
  const legacy = jar.get(legacySessionCookie)?.value;
  const legacyUser = await sessionIdentity(legacy);
  if (selected?.legacy || (legacyUser && accountSurface(legacyUser.role) === role)) {
    if (!selected?.legacy) await revoke(legacy);
    jar.delete(legacySessionCookie);
    jar.delete(legacyUnlockCookie);
  }
  return new Response(null, { status: 303, headers: { Location: "/" } });
}
