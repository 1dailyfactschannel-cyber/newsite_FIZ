import { ops } from "./operations";
import { financeAmounts } from "./finance";
import type { Snapshot, Order } from "./index";

export function paymentMethodLabel(order: Order) {
  return order.paymentMethod === "demo_online"
    ? "Онлайн (тест)"
    : order.paymentMethod === "invoice"
      ? "По счёту"
      : "Не выбран";
}
export function paymentStatusLabel(order: Order, s?: Snapshot) {
  if (s && order.payment === "Не оплачено" && financeAmounts(s, order).received > 0)
    return order.paymentMethod === "demo_online"
      ? "Частичный возврат (тест)"
      : ops(s).payments.find((p) => p.order === order.id && p.status !== "Подписка")?.status === "Возврат"
        ? "Частичный возврат"
        : "Частично оплачено";
  if (order.paymentMethod === "demo_online" && order.payment === "Возврат") return "Возврат (тест)";
  return order.paymentMethod === "demo_online" && order.payment === "Оплачено" ? "Оплачено (тест)" : order.payment;
}
