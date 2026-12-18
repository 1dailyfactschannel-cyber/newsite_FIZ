import type { Order } from '../../../packages/contracts';
export const reminderOptions = [7, 14, 30, 60, 90] as const;
export function fiscalReminderDue(order: Order, today = new Date().toISOString().slice(0, 10)) {
  if (!order.fiscalExpiresOn || !order.reminderDays || order.reminderDismissedFor === order.fiscalExpiresOn) return false;
  return Date.parse(order.fiscalExpiresOn) - Date.parse(today) <= order.reminderDays * 86400000;
}
