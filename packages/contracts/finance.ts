import type { Order, Snapshot } from "./index";
import { ops, paidAmount, type Ops } from "./operations";
export type PaymentEntry = Ops["payments"][number];
export const paymentKinds = ["Приход", "Возврат"] as const;
export type PaymentKind = (typeof paymentKinds)[number];
export function invoiceFor(s: Snapshot, o: Order) {
  return ops(s).invoices.find((i) => i.order === o.id);
}
export function financeAmounts(s: Snapshot, o: Order) {
  // New invoices keep a fixed total; legacy orders have their original order amount.
  const total = invoiceFor(s, o)?.snapshot?.amount ?? o.amount;
  const received = paidAmount(s, o);
  return { total, received, remaining: Math.max(0, Math.round((total - received) * 100) / 100) };
}
export function invoiceIssue(s: Snapshot, o: Order) {
  if (invoiceFor(s, o)) return "Счёт уже создан";
  if (o.paymentMethod === "demo_online") return "Заказ оплачен онлайн (тестовый режим)";
  if (o.stage === "Отменён" || o.stage === "Завершён" || o.payment !== "Не оплачено" || paidAmount(s, o) > 0)
    return "Счёт недоступен для текущего состояния заявки";
  if (o.amount <= 0) return "Сумма счёта должна быть положительной";
  return "";
}
export function settlementAvailability(s: Snapshot, o: Order, kind: PaymentKind) {
  const { received, remaining } = financeAmounts(s, o);
  if (kind === "Возврат") return { max: received, issue: received > 0 ? "" : "Нет суммы для возврата" };
  if (o.stage === "Отменён") return { max: 0, issue: "Заявка отменена" };
  if (o.paymentMethod === "demo_online")
    return { max: 0, issue: "Тестовая онлайн-оплата не принимает ручные поступления" };
  if (o.requiresInvoice && !invoiceFor(s, o)) return { max: 0, issue: "Сначала выставьте счёт" };
  return { max: remaining, issue: remaining > 0 ? "" : "Задолженность отсутствует" };
}
export function paymentSource(s: Snapshot, p: PaymentEntry) {
  if (p.status === "Подписка" && s.orders.find((o) => o.id === p.order)?.paymentMethod === "demo_online") return "demo";
  if (p.source) return p.source;
  if (p.status === "Подписка") return "subscription";
  if (p.status === "Тестовая онлайн-оплата" || s.orders.find((o) => o.id === p.order)?.paymentMethod === "demo_online")
    return "demo";
  return p.reference ? "manual" : "legacy";
}
export const sourceLabels = {
  manual: "Ручная запись",
  demo: "Тест",
  legacy: "Ранее внесено",
  subscription: "Подписка",
} as const;
export function paymentDirection(p: PaymentEntry) {
  if (p.status === "Возврат") return "refund" as const;
  if (["Поступление", "Оплачено", "Тестовая онлайн-оплата", "Подписка"].includes(p.status)) return "receipt" as const;
  return "unknown" as const;
}
export function paymentLedgerTotals(s: Snapshot, entries: PaymentEntry[] = ops(s).payments) {
  const totals = { received: 0, refunds: 0, demoReceived: 0, demoRefunds: 0, subscriptions: 0 };
  for (const entry of entries) {
    const source = paymentSource(s, entry),
      direction = paymentDirection(entry),
      amount = Math.round(entry.amount * 100);
    if (source === "subscription") {
      if (direction === "receipt") totals.subscriptions += amount;
      continue;
    }
    if (direction === "receipt") totals[source === "demo" ? "demoReceived" : "received"] += amount;
    if (direction === "refund") totals[source === "demo" ? "demoRefunds" : "refunds"] += amount;
  }
  return {
    received: totals.received / 100,
    refunds: totals.refunds / 100,
    demoReceived: totals.demoReceived / 100,
    demoRefunds: totals.demoRefunds / 100,
    subscriptions: totals.subscriptions / 100,
  };
}
