import type { Snapshot } from "../../../packages/contracts";
import type { Identity } from "../../../packages/contracts/identity";
import { project } from "./access";

/** Protect the shared demo snapshot without deleting audit/history or blocking shrinking edits. */
export function accountDataBytes(state: Snapshot, actor: Identity): number {
  const view = project(state, actor);
  const own = {
    customers: view.customers,
    orders: view.orders,
    tickets: view.tickets,
    documents: view.documents,
    devices: view.devices,
    engineers: view.engineers,
    audit: state.audit.filter((event) => event.actorId === actor.id),
    notifications: view.notificationEvents,
  };
  return new TextEncoder().encode(JSON.stringify(own)).byteLength;
}
export function checkDevQuota(before: number, after: number) {
  if (after > 300_000 && after > before)
    throw new Error("Превышена квота данных dev-аккаунта. Обратитесь к администратору.");
}
