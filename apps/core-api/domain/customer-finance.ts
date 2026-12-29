import type { Order } from "../../../packages/contracts";
import { lifecycleAlerts } from "../../../packages/contracts/lifecycle";
export const reminderOptions = [7, 14, 30, 60, 90] as const;
export function fiscalReminderDue(order: Order, today = new Date().toISOString().slice(0, 10)) {
  return lifecycleAlerts([order], today).some((a) => a.kind === "fiscal");
}
