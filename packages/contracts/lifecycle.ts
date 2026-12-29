import type { Order, Device, CustomerProfile } from "./index";
import { isPhysical } from "./product-kind";

export const subscriptionStates = ["active", "paused", "cancelled"] as const;
export const licenseStates = ["pending", "active", "suspended", "revoked"] as const;
export type SubscriptionState = (typeof subscriptionStates)[number];
export type LicenseState = (typeof licenseStates)[number];
export const serviceKinds = ["billing", "license", "fiscal", "ofd", "warranty"] as const;
export type ServiceKind = (typeof serviceKinds)[number];
export type ServiceAlert = { orderId: string; kind: ServiceKind; date: string; daysLeft: number };
export const serviceLabels: Record<ServiceKind, string> = {
  billing: "Продление подписки",
  license: "Срок лицензии",
  fiscal: "Замена ФН",
  ofd: "Продление ОФД",
  warranty: "Окончание гарантии",
};
export const subscriptionLabels: Record<SubscriptionState, string> = {
  active: "Активна",
  paused: "Приостановлена",
  cancelled: "Отменена",
};
export const licenseLabels: Record<LicenseState, string> = {
  pending: "Не выдана",
  active: "Активна",
  suspended: "Приостановлена",
  revoked: "Отозвана",
};
export const serviceEligible = (o: Order) => o.payment === "Оплачено" && o.stage !== "Отменён";
export const subscriptionState = (o: Order): SubscriptionState =>
  o.subscriptionState ?? (o.nextBillingOn ? "active" : "paused");
export const licenseState = (o: Order): LicenseState => o.licenseState ?? "pending";
export const serviceRevision = (o: Order) => o.serviceRevision ?? 0;
export const daysUntil = (date: string, today: string) =>
  Math.round((Date.parse(date.slice(0, 10)) - Date.parse(today.slice(0, 10))) / 86400000);
export function dateStatus(date: string | undefined, today: string, threshold = 30) {
  if (!date || !Number.isFinite(daysUntil(date, today))) return "Не задано";
  const days = daysUntil(date, today);
  return days < 0 ? "Просрочено" : days <= threshold ? "Скоро истекает" : "В сроке";
}
export const reminderPeriods = [7, 14, 30, 60, 90] as const;
export const defaultReminderDays = 30;
export function customerReminderDays(profile?: CustomerProfile) {
  return profile?.serviceReminderDays ?? defaultReminderDays;
}
export function equipmentWarrantyDates(o: Order, devices: Device[] = []): string[] {
  if (!isPhysical(o)) return [];
  const all = devices.filter((d) => d.orderId === o.id && (!o.customerId || d.customerId === o.customerId));
  const linked = all.filter((d) => !d.returnedAt);
  const dates = linked.map((d) => d.warranty || o.warrantyExpiresOn || "");
  if (!all.length || all.length < o.quantity) dates.push(o.warrantyExpiresOn || "");
  return [...new Set(dates.filter(Boolean))].sort();
}
export function serviceDates(
  o: Order,
  devices: Device[] = [],
): { kind: ServiceKind; date: string; threshold: number }[] {
  return [
    ...(subscriptionState(o) === "active" && o.nextBillingOn
      ? [{ kind: "billing" as const, date: o.nextBillingOn, threshold: 7 }]
      : []),
    ...(licenseState(o) === "active" && o.licenseExpiresOn
      ? [{ kind: "license" as const, date: o.licenseExpiresOn, threshold: 30 }]
      : []),
    ...(isPhysical(o) && o.fiscalExpiresOn
      ? [{ kind: "fiscal" as const, date: o.fiscalExpiresOn, threshold: o.reminderDays ?? 30 }]
      : []),
    ...(isPhysical(o) && o.ofdExpiresOn ? [{ kind: "ofd" as const, date: o.ofdExpiresOn, threshold: 30 }] : []),
    ...equipmentWarrantyDates(o, devices).map((date) => ({ kind: "warranty" as const, date, threshold: 30 })),
  ];
}
export function customerAlertEnabled(kind: ServiceKind, profile?: CustomerProfile) {
  return kind === "fiscal"
    ? profile?.notifyFiscal !== false
    : kind === "warranty"
      ? profile?.notifyWarranty !== false
      : profile?.notifyService !== false;
}
export function lifecycleAlerts(
  orders: Order[],
  today: string,
  unread = true,
  options: { devices?: Device[]; customer?: CustomerProfile } = {},
): ServiceAlert[] {
  return orders
    .filter(serviceEligible)
    .flatMap((o) =>
      serviceDates(o, options.devices).flatMap(({ kind, date, threshold }) => {
        const daysLeft = daysUntil(date, today);
        const read =
          kind === "warranty"
            ? o.warrantyRemindersRead?.includes(date)
            : kind === "fiscal"
              ? o.reminderDismissedFor === date
              : o.serviceReminderRead?.[kind] === date;
        const period = unread
          ? options.customer
            ? customerReminderDays(options.customer)
            : threshold
          : kind === "billing"
            ? 7
            : 30;
        return Number.isFinite(daysLeft) &&
          period > 0 &&
          daysLeft <= period &&
          (!unread || !read) &&
          (!unread || !options.customer || customerAlertEnabled(kind, options.customer))
          ? [{ orderId: o.id, kind, date, daysLeft }]
          : [];
      }),
    )
    .sort((a, b) => a.daysLeft - b.daysLeft);
}
export function nextBillingDate(date: string, anchor: number) {
  const d = new Date(date);
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + 1);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(anchor, last));
  return d.toISOString().slice(0, 10);
}
