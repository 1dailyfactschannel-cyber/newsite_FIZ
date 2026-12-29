import { extras, type Order, type Snapshot } from "./index";
import { closed } from "./crm-view";
import { balances, ops, type Movement } from "./operations";
import { allProducts, allExtras, physicalProduct } from "./catalog-items";
import { isDrive } from "./configuration";

export const returnWarehouse = "Карантин возвратов";
export const serialKey = (serial: string) => serial.trim().toLowerCase();
export { isPhysical } from "./product-kind";
import { isPhysical } from "./product-kind";
export const stockKitForSelection = (productId: string, selected: string[], s?: Snapshot) =>
  physicalProduct(productId, s)
    ? [
        allProducts(s).find((p) => p.id === productId)!.name,
        ...allExtras(s)
          .filter((e) => isDrive(e.id) && selected.includes(e.id))
          .map((e) => e.name),
      ]
    : [];
export function orderKit(o: Order) {
  if (!isPhysical(o)) return [];
  if (o.stockKit) return o.stockKit;
  // Older orders have only the exact catalog names saved in services. Ambiguous phrases are not inferred.
  const drives = extras.filter(
    (e) =>
      isDrive(e.id) &&
      o.services
        .split(",")
        .map((x) => x.trim())
        .includes(e.name),
  );
  return [o.product, ...(drives.length === 1 ? [drives[0].name] : [])];
}
export const activeStockOrder = (s: Snapshot, o: Order) =>
  isPhysical(o) && !closed(o) && !s.crm?.records[o.id]?.details.archived;
export const reservations = (s: Snapshot) => ops(s).reservations ?? [];
export const reservedForSku = (s: Snapshot, orderId: string, sku: string, warehouse?: string) =>
  reservations(s)
    .filter((r) => r.orderId === orderId && r.sku === sku && (warehouse === undefined || r.warehouse === warehouse))
    .reduce((n, r) => n + r.qty, 0);
export const reservedFor = (s: Snapshot, orderId: string, warehouse?: string) =>
  reservedForSku(s, orderId, s.orders.find((o) => o.id === orderId)?.product ?? "", warehouse);
export const shippedFor = (s: Snapshot, orderId: string) =>
  ops(s)
    .movements.filter((m) => m.kind === "Отгрузка" && m.order === orderId)
    .reduce((n, m) => n + m.qty, 0);
export const returnedFor = (s: Snapshot, orderId: string) =>
  ops(s)
    .movements.filter((m) => m.kind === "Возврат оборудования" && m.order === orderId)
    .reduce((n, m) => n + m.qty, 0);
export const remainingToShip = (s: Snapshot, o: Order) => Math.max(0, o.quantity - shippedFor(s, o.id));
export const returnMovements = (s: Snapshot, shipmentId: string) =>
  ops(s).movements.filter((m) => m.kind === "Возврат оборудования" && m.sourceMovementId === shipmentId);
export const returnableQty = (s: Snapshot, m: Movement) =>
  m.kind === "Отгрузка" ? Math.max(0, m.qty - returnMovements(s, m.id).reduce((n, r) => n + r.qty, 0)) : 0;
export const returnableSerials = (s: Snapshot, m: Movement) => {
  const returned = new Set(
    returnMovements(s, m.id)
      .flatMap((r) => r.serials ?? [])
      .map(serialKey),
  );
  return (m.serials ?? []).filter((sn) => !returned.has(serialKey(sn)));
};
// Returns are serialized from their first return through transfers and subsequent shipment.
export function trackedReturns(s: Snapshot) {
  const tracked = new Map<string, { serial: string; sku: string; warehouse: string }>();
  for (const m of [...ops(s).movements].reverse()) {
    for (const serial of m.serials ?? []) {
      const key = serialKey(serial);
      if (m.kind === "Возврат оборудования" || m.kind === "Приход")
        tracked.set(key, { serial, sku: m.sku, warehouse: m.warehouse });
      if (m.kind === "Перемещение" && tracked.has(key)) tracked.set(key, { serial, sku: m.sku, warehouse: m.to });
      if (m.kind === "Отгрузка") tracked.delete(key);
    }
  }
  return tracked;
}
export function serialAvailable(s: Snapshot, serial: string, sku?: string, warehouse?: string) {
  if (s.devices.some((d) => serialKey(d.serial) === serialKey(serial) && !d.returnedAt)) return false;
  const tracked = trackedReturns(s).get(serialKey(serial));
  return !tracked || (tracked.sku === sku && tracked.warehouse === warehouse && warehouse !== returnWarehouse);
}
export function trackedAt(s: Snapshot, sku: string, warehouse: string) {
  return [...trackedReturns(s).values()].filter((t) => t.sku === sku && t.warehouse === warehouse);
}
export function serializedQuantityIssue(
  s: Snapshot,
  sku: string,
  warehouse: string,
  qty: number,
  serials: string[],
  transfer = false,
) {
  const keys = serials.map(serialKey),
    tracked = trackedReturns(s),
    at = trackedAt(s, sku, warehouse);
  if (keys.length > qty || new Set(keys).size !== keys.length)
    return "Укажите уникальный серийный номер каждого устройства";
  if (
    keys.some((key) => {
      const t = tracked.get(key);
      return transfer
        ? !t || t.sku !== sku || t.warehouse !== warehouse
        : !!t && (t.sku !== sku || t.warehouse !== warehouse);
    })
  )
    return "Серийный номер находится на другом складе или не числится на складе";
  const named = keys.filter((key) => tracked.has(key)).length;
  return qty - named > stockPosition(s, sku, warehouse).qty - at.length
    ? "Укажите серийные номера учтённых устройств, которые входят в операцию"
    : "";
}
export function stockRows(s: Snapshot) {
  const held = reservations(s);
  return balances(ops(s).movements).map((b) => {
    const reserved = held.filter((r) => r.sku === b.sku && r.warehouse === b.warehouse).reduce((n, r) => n + r.qty, 0);
    return {
      ...b,
      reserved,
      available: b.warehouse === returnWarehouse ? 0 : b.qty - reserved,
      quarantine: b.warehouse === returnWarehouse ? b.qty : 0,
    };
  });
}
export function stockPosition(s: Snapshot, sku: string, warehouse: string) {
  return (
    stockRows(s).find((b) => b.sku === sku && b.warehouse === warehouse) ?? {
      sku,
      warehouse,
      qty: 0,
      value: 0,
      reserved: 0,
      available: 0,
      quarantine: 0,
    }
  );
}
export function kitAvailability(s: Snapshot, o: Order, warehouse: string) {
  return orderKit(o).map((sku) => {
    const b = stockPosition(s, sku, warehouse),
      own = reservedForSku(s, o.id, sku, warehouse);
    return { sku, qty: b.qty, available: b.available, reserved: own, elsewhere: reservedForSku(s, o.id, sku) - own };
  });
}
export function reserveLimit(s: Snapshot, o: Order, warehouse: string) {
  if (warehouse === returnWarehouse || !isPhysical(o)) return 0;
  return Math.max(
    0,
    Math.min(
      remainingToShip(s, o),
      ...kitAvailability(s, o, warehouse).map((b) =>
        Math.min(b.available + b.reserved, remainingToShip(s, o) - b.elsewhere),
      ),
    ),
  );
}
export const shipLimit = reserveLimit;
