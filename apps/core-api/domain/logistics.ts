import type { Command, Snapshot } from "../../../packages/contracts";
import { ops } from "../../../packages/contracts/operations";
import { appendHistory, now } from "./rules";
export function saveShipmentTracking(s: Snapshot, c: Extract<Command, { type: "saveShipmentTracking" }>) {
  const o = s.orders.find((x) => x.id === c.orderId),
    m = ops(s).movements.find((x) => x.id === c.movementId && x.order === c.orderId && x.kind === "Отгрузка");
  if (!o || !m || o.stage === "Отменён") throw new Error("Отгрузка не найдена или заказ отменён");
  const old = o.shipmentTracking?.find((x) => x.movementId === m.id);
  if ((old?.revision ?? 0) !== c.revision) throw new Error("Данные доставки изменились. Обновите заявку");
  if (c.status !== "Подготовка" && (!c.carrier.trim() || !c.trackingNumber.trim()))
    throw new Error("Укажите перевозчика и номер отправления");
  if (old?.status === "Доставлено" && c.status !== "Доставлено")
    throw new Error("Доставленная отправка не может вернуться в обработку");
  const entry = {
    movementId: m.id,
    carrier: c.carrier,
    trackingNumber: c.trackingNumber,
    status: c.status,
    expectedOn: c.expectedOn,
    revision: c.revision + 1,
    updatedAt: now(),
  };
  o.shipmentTracking = [...(o.shipmentTracking ?? []).filter((x) => x.movementId !== m.id), entry];
  o.history = appendHistory(o.history, "Доставка · " + entry.status + " · " + entry.trackingNumber);
  return o.id;
}
