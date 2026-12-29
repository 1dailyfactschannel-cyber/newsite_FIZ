import type { Snapshot, CustomerProfile } from "./index";
import type { OperatorRight } from "./operator-access-schema";
import { getCRM, rowFor } from "./crm-view";
import { serviceLabels, type ServiceAlert } from "./lifecycle";
export const notificationCategories = ["Заявки", "Документы", "Финансы", "Доставка", "Сроки", "Поддержка"] as const;
export type NotificationCategory = (typeof notificationCategories)[number];
const operatorCategorySection: Record<NotificationCategory, OperatorRight> = {
  Заявки: "Заявки",
  Документы: "Документы",
  Финансы: "Финансы",
  Доставка: "Заявки",
  Сроки: "Финансы",
  Поддержка: "Сервис",
};
export function operatorNotificationCategories(rights: readonly OperatorRight[]): NotificationCategory[] {
  return notificationCategories.filter((category) => rights.includes(operatorCategorySection[category]));
}
export type Notice = {
  id: string;
  category: NotificationCategory;
  title: string;
  description: string;
  at: string;
  read: boolean;
  orderId?: string;
};
export type NotificationEvent = Omit<Notice, "read"> & { sourceId: string };
export type NotificationPreferences = { muted: NotificationCategory[]; read: string[] };
export function noticeFeed(
  s: Snapshot,
  alerts: ServiceAlert[],
  prefs: NotificationPreferences,
  role: string,
  profile?: CustomerProfile,
): Notice[] {
  const out: Notice[] = [];
  const add = (
    id: string,
    category: NotificationCategory,
    title: string,
    description: string,
    at: string,
    orderId?: string,
  ) => out.push({ id, category, title, description, at, orderId, read: prefs.read.includes(id) });
  for (const n of s.notificationEvents ?? []) add(n.id, n.category, n.title, n.description, n.at, n.orderId);
  const has = (category: NotificationCategory, sourceId: string) =>
    s.notificationEvents?.some((n) => n.category === category && n.sourceId === sourceId);
  for (const a of alerts)
    add(
      "term:" + a.orderId + ":" + a.kind + ":" + a.date,
      "Сроки",
      serviceLabels[a.kind],
      a.orderId + " · " + a.date,
      a.date,
      a.orderId,
    );
  if (role !== "customer") {
    for (const a of s.crm?.alerts ?? []) add("crm:" + a.id, "Заявки", a.body, a.order, a.at, a.order);
    const crm = getCRM(s),
      time = Date.now();
    for (const order of s.orders) {
      const r = crm.records[order.id];
      if (!r || r.details.archived) continue;
      if (!crm.config.muted.includes("Напоминание"))
        for (const i of r.items)
          if (i.kind !== "Комментарий" && !i.done && Date.parse(i.due) <= time)
            add("task:" + i.id + ":" + i.due, "Заявки", i.body, order.id, i.due, order.id);
      if (!crm.config.muted.includes("Срок нарушен")) {
        const row = rowFor(s, order, crm, time);
        if (row.late)
          add(
            "sla:" + order.id + ":" + r.entered,
            "Заявки",
            "Нарушен срок · " + order.customer,
            order.id,
            row.cells.due || r.entered,
            order.id,
          );
      }
    }
  }
  if (role === "customer" || role === "admin" || role === "operator") {
    for (const o of s.orders) {
      if (!has("Заявки", o.id))
        add("order:" + o.id + ":" + o.stage, "Заявки", o.stage, o.product + " · " + o.id, o.created, o.id);
      if (role !== "operator" || s.operator?.rights.includes("Заявки"))
        for (const t of o.shipmentTracking ?? [])
          if (!has("Доставка", t.movementId))
            add(
              "shipment:" + t.movementId + ":" + t.revision,
              "Доставка",
              t.status,
              [o.id, t.carrier, t.trackingNumber].filter(Boolean).join(" · "),
              t.updatedAt,
              o.id,
            );
    }
    if (role !== "operator" || s.operator?.rights.includes("Документы"))
      for (const d of s.documents)
        if (!has("Документы", d.id))
          add(
            "document:" + d.id + ":" + d.status,
            "Документы",
            d.title,
            d.status + " · " + d.orderId,
            d.updated,
            d.orderId,
          );
    if (role !== "operator" || s.operator?.rights.includes("Финансы"))
      for (const p of s.ops?.payments ?? [])
        add(
          "payment:" + p.order + ":" + p.at + ":" + p.status,
          "Финансы",
          p.status,
          p.order + " · " + p.amount + " ₽",
          p.at,
          p.order,
        );
    if (role === "customer" && profile?.notifyReplies !== false)
      for (const t of s.tickets)
        for (const m of t.messages ?? [])
          if (m.author !== "Клиент")
            add("reply:" + t.id + ":" + m.id, "Поддержка", t.subject, m.text.slice(0, 160), m.created, t.orderId);
  }
  const allowed =
    role === "operator" ? operatorNotificationCategories(s.operator?.rights ?? []) : notificationCategories;
  return [...new Map(out.map((n) => [n.id, n])).values()]
    .filter((n) => allowed.includes(n.category) && !prefs.muted.includes(n.category))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 200);
}
