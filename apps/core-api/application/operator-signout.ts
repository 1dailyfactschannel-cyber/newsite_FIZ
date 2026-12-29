import type { Snapshot } from "../../../packages/contracts";
import type { Identity } from "../../../packages/contracts/identity";
import { activeOperator } from "../domain/operator-access";
import { lineStatus } from "../../../packages/contracts/operator-routing";
import { getCRM } from "../../../packages/contracts/crm-view";
import { applyCommand } from "./commands";

/** Logout records offline only for the verified operator, not another employee. */
export function signOutOperator(s: Snapshot, actor: Identity) {
  const p = activeOperator(s, actor);
  if (!p || actor.mustChange || lineStatus(getCRM(s), p.id) === "offline") return false;
  applyCommand(s, { type: "setLineStatus", employeeId: p.id, status: "offline" }, actor);
  return true;
}
