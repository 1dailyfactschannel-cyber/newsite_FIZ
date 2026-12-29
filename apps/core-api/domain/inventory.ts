import { extras } from "../../../packages/contracts";
import { isDrive } from "../../../packages/contracts/configuration";
import type { Snapshot, Order } from "../../../packages/contracts";
import {
  activeStockOrder,
  isPhysical,
  remainingToShip,
  reservedFor,
  reservedForSku,
  reserveLimit,
  stockPosition,
  shipLimit,
  serialKey,
  serialAvailable,
  reservations,
  orderKit,
  returnWarehouse,
  returnableQty,
  returnableSerials,
  trackedAt,
  serializedQuantityIssue,
} from "../../../packages/contracts/inventory";
import { ops, type Movement, type Operation, type StockReservation } from "../../../packages/contracts/operations";
import { appendHistory, now } from "./rules";

const check = (condition: unknown, message: string) => {
  if (!condition) throw new Error(message);
};
const id = () => crypto.randomUUID();
const rounded = (value: number) => Math.round(value * 100) / 100;
type Position = ReturnType<typeof stockPosition>;
function withdrawalValue(b: Position, qty: number) {
  return qty === b.qty ? b.value : rounded((b.value * qty) / b.qty);
}
function checkValue(value: number) {
  check(Number.isSafeInteger(Math.round(value * 100)) && value >= 0, "Слишком большая стоимость операции");
}
function checkAddition(b: Position, qty: number, value: number) {
  checkValue(b.value + value);
  check(Number.isSafeInteger(b.qty + qty), "Превышен допустимый размер остатка");
}
function setReservation(s: Snapshot, r: StockReservation, reason: string) {
  const a = (s.ops ??= ops(s)),
    current = reservedForSku(s, r.orderId, r.sku, r.warehouse);
  if (current === r.qty) return false;
  a.reservations = reservations(s).filter(
    (x) => x.orderId !== r.orderId || x.warehouse !== r.warehouse || x.sku !== r.sku,
  );
  if (r.qty) a.reservations.push(r);
  (a.reservationEvents ??= []).unshift({ ...r, id: id(), at: now(), delta: r.qty - current, reason });
  return true;
}
export function reserveStock(s: Snapshot, c: Extract<Operation, { type: "stockReserve" }>) {
  const o = s.orders.find((o) => o.id === c.orderId);
  if (!o) throw new Error("Заявка не найдена");
  const current = reservedFor(s, o.id, c.warehouse);
  check(current === c.expectedQty || current === c.qty, "Резерв изменился. Обновите данные.");
  check(Number.isSafeInteger(c.qty) && c.qty >= 0 && c.qty <= 100000, "Проверьте количество");
  if (c.qty > 0) {
    check(activeStockOrder(s, o), "Резервирование доступно для активной заявки на оборудование");
    check(
      c.qty <= reserveLimit(s, o, c.warehouse),
      "Недостаточно свободного товара или комплектующих, либо превышен остаток заявки",
    );
  }
  const kit = orderKit(o),
    held = reservations(s).filter((r) => r.orderId === o.id && r.warehouse === c.warehouse);
  let changed = false;
  for (const sku of new Set([...kit, ...held.map((r) => r.sku)])) {
    const qty = kit.includes(sku) ? c.qty : 0;
    const former = reservedForSku(s, o.id, sku, c.warehouse);
    changed =
      setReservation(
        s,
        { orderId: o.id, sku, warehouse: c.warehouse, qty },
        qty > former ? "Резервирование" : "Снятие резерва",
      ) || changed;
  }
  return {
    entity: o.id,
    action: changed ? "Резерв комплекта · " + c.warehouse + " · " + current + " → " + c.qty + " шт." : "",
  };
}
export function releaseClosedReservations(s: Snapshot) {
  for (const r of [...reservations(s)]) {
    const o = s.orders.find((o) => o.id === r.orderId);
    if (!o || !activeStockOrder(s, o)) setReservation(s, { ...r, qty: 0 }, "Заявка закрыта или архивирована");
  }
}
function existingRequest(s: Snapshot, requestId: string | undefined) {
  return requestId ? ops(s).movements.find((x) => x.requestId === requestId) : undefined;
}
export function moveStock(s: Snapshot, c: Extract<Operation, { type: "stockMove" }>, onShip: (o: Order) => void) {
  const a = (s.ops ??= ops(s)),
    m = c.data;
  const old = existingRequest(s, m.requestId);
  if (old) {
    const same =
      old.kind === m.kind &&
      old.sku === m.sku &&
      old.qty === m.qty &&
      old.warehouse === m.warehouse &&
      old.to === m.to &&
      old.order === m.order &&
      old.cost === m.cost &&
      JSON.stringify(old.serials ?? []) === JSON.stringify(m.serials ?? []);
    check(same, "Номер складской операции уже используется");
    return { entity: m.kind === "Отгрузка" ? m.order : old.id, action: "" };
  }
  check(
    Number.isSafeInteger(m.qty) &&
      m.qty > 0 &&
      m.qty <= 100000 &&
      Number.isFinite(m.cost) &&
      m.cost >= 0 &&
      m.cost <= 100000000,
    "Проверьте количество и стоимость",
  );
  const b = stockPosition(s, m.sku, m.warehouse);
  if (m.kind !== "Приход") check(b.qty >= m.qty, "Недостаточно товара на складе");
  if (m.kind === "Перемещение") {
    check(m.to && m.to !== m.warehouse, "Выберите другой склад");
    check(b.qty - b.reserved >= m.qty, "Товар зарезервирован под заявки");
  }
  if (m.kind === "Приход" && m.serials?.length) {
    check(
      !extras.some((e) => isDrive(e.id) && e.name === m.sku),
      "ФН пока учитываются количественно; серийность поддерживается для оборудования",
    );
    const keys = m.serials.map(serialKey);
    check(
      keys.length === m.qty && new Set(keys).size === keys.length,
      "Укажите уникальный серийный номер каждой единицы",
    );
    check(
      keys.every(
        (key) =>
          !a.movements.some((x) => x.serials?.some((sn) => serialKey(sn) === key)) &&
          !s.devices.some((d) => serialKey(d.serial) === key),
      ),
      "Серийный номер уже находится в учёте",
    );
  }
  let o: Order | undefined, customer: Snapshot["customers"][number] | undefined;
  const serials = m.serials?.map((x) => x.trim());
  let components: { sku: string; value: number }[] = [];
  if (m.kind === "Перемещение") {
    const issue = serializedQuantityIssue(s, m.sku, m.warehouse, m.qty, serials ?? [], true);
    check(!issue, issue);
  }
  if (m.kind === "Отгрузка") {
    o = s.orders.find((x) => x.id === m.order);
    if (!o) throw new Error("Заявка не найдена");
    check(o.payment === "Оплачено" && o.stage !== "Отменён", "Для отгрузки нужна оплаченная заявка");
    check(activeStockOrder(s, o), "Отгрузка доступна для активной заявки на оборудование");
    check(m.sku === o.product && m.qty <= remainingToShip(s, o), "Проверьте товар и количество по заказу");
    check(
      m.qty <= shipLimit(s, o, m.warehouse),
      "Недостаточно свободного товара или комплектующих, либо резерв расположен на другом складе",
    );
    check(!o.requiresInvoice || serials !== undefined, "Укажите серийные номера отгружаемого оборудования");
    const issue = serializedQuantityIssue(s, m.sku, m.warehouse, m.qty, serials ?? []);
    check(!issue, issue);
    if (serials !== undefined) {
      check(
        isPhysical(o) &&
          serials.length === m.qty &&
          serials.every((x) => x.length > 0 && x.length <= 180) &&
          new Set(serials.map(serialKey)).size === serials.length,
        "Укажите уникальный серийный номер каждого устройства",
      );
      check(
        serials.every((sn) => serialAvailable(s, sn, m.sku, m.warehouse)),
        "Серийный номер уже зарегистрирован",
      );
      customer = s.customers.find((x) => x.id === o?.customerId);
      check(customer, "Сначала свяжите заявку с карточкой клиента");
    }
    components = orderKit(o)
      .filter((sku) => sku !== o!.product)
      .map((sku) => ({ sku, value: withdrawalValue(stockPosition(s, sku, m.warehouse), m.qty) }));
    for (const component of components) checkValue(component.value);
  }
  const value = m.kind === "Приход" ? rounded(m.cost * m.qty) : withdrawalValue(b, m.qty);
  checkValue(value);
  if (m.kind !== "Отгрузка") checkAddition(m.kind === "Приход" ? b : stockPosition(s, m.sku, m.to), m.qty, value);
  const movementId = id(),
    at = now();
  if (o) {
    for (const sku of orderKit(o)) {
      const held = reservedForSku(s, o.id, sku, m.warehouse);
      if (held)
        setReservation(s, { orderId: o.id, sku, warehouse: m.warehouse, qty: Math.max(0, held - m.qty) }, "Отгрузка");
    }
    for (const component of components)
      a.movements.unshift({
        id: id(),
        at,
        kind: "Комплектующая",
        sku: component.sku,
        warehouse: m.warehouse,
        to: "",
        order: o.id,
        qty: m.qty,
        cost: 0,
        value: component.value,
        sourceMovementId: movementId,
      });
    if (customer && serials)
      for (const serial of serials)
        s.devices.unshift({
          id: id(),
          orderId: o.id,
          shipmentId: movementId,
          customerId: customer.id,
          customer: customer.name,
          model: o.product,
          serial,
          location: "Не указано",
          status: "Назначено",
          version: "",
          warranty: "",
          history: [{ at, text: "Создан паспорт при отгрузке · " + o.id }],
        });
    o.history = appendHistory(
      o.history,
      "Отгружено · " + m.qty + " шт." + (components.length ? " · с комплектующими" : ""),
    );
  }
  a.movements.unshift({ ...m, ...(serials ? { serials } : {}), id: movementId, at, value });
  if (o && remainingToShip(s, o) === 0) onShip(o);
  return { entity: o?.id ?? movementId, action: m.kind + " · " + m.sku + " × " + m.qty };
}
export function countStock(s: Snapshot, c: Extract<Operation, { type: "stockCount" }>) {
  const old = existingRequest(s, c.requestId);
  if (old) {
    check(
      old.sku === c.sku &&
        old.warehouse === c.warehouse &&
        old.expectedQty === c.expectedQty &&
        old.countedQty === c.countedQty &&
        old.cost === c.unitCost &&
        old.reason === c.reason &&
        ["Излишек", "Недостача", "Инвентаризация"].includes(old.kind),
      "Номер складской операции уже используется",
    );
    return { entity: old.id, action: "" };
  }
  const b = stockPosition(s, c.sku, c.warehouse);
  check(b.qty === c.expectedQty, "Остаток изменился. Пересчитайте товар");
  check(
    Number.isSafeInteger(c.countedQty) &&
      c.countedQty >= 0 &&
      c.countedQty <= 100000 &&
      Number.isFinite(c.unitCost) &&
      c.unitCost >= 0 &&
      c.unitCost <= 100000000 &&
      !!c.reason.trim(),
    "Проверьте количество, стоимость и причину",
  );
  check(
    c.countedQty >= trackedAt(s, c.sku, c.warehouse).length,
    "Недостача затрагивает серийные возвраты. Сначала разберите расхождение по серийным номерам",
  );
  check(c.countedQty >= b.reserved, "Недостача затрагивает резерв. Сначала снимите или перераспределите резерв");
  const delta = c.countedQty - b.qty,
    kind = delta > 0 ? "Излишек" : delta < 0 ? "Недостача" : "Инвентаризация";
  const value = delta > 0 ? rounded(c.unitCost * delta) : delta < 0 ? withdrawalValue(b, -delta) : 0;
  checkValue(value);
  if (delta > 0) checkAddition(b, delta, value);
  const movement: Movement = {
    id: id(),
    at: now(),
    kind,
    sku: c.sku,
    warehouse: c.warehouse,
    to: "",
    order: "",
    qty: Math.abs(delta),
    cost: c.unitCost,
    value,
    requestId: c.requestId,
    reason: c.reason,
    expectedQty: c.expectedQty,
    countedQty: c.countedQty,
  };
  (s.ops ??= ops(s)).movements.unshift(movement);
  return { entity: movement.id, action: "Инвентаризация · " + c.sku + " · " + b.qty + " → " + c.countedQty };
}
export function returnStock(s: Snapshot, c: Extract<Operation, { type: "stockReturn" }>) {
  const serials = c.serials?.map((sn) => sn.trim());
  const old = existingRequest(s, c.requestId);
  if (old) {
    check(
      old.kind === "Возврат оборудования" &&
        old.sourceMovementId === c.shipmentId &&
        old.qty === c.qty &&
        old.reason === c.reason &&
        JSON.stringify(old.serials ?? []) === JSON.stringify(serials ?? []),
      "Номер складской операции уже используется",
    );
    return { entity: old.order, action: "" };
  }
  const a = (s.ops ??= ops(s)),
    shipment = a.movements.find((m) => m.id === c.shipmentId && m.kind === "Отгрузка");
  if (!shipment) throw new Error("Отгрузка не найдена");
  check(
    Number.isSafeInteger(c.qty) && c.qty > 0 && c.qty <= returnableQty(s, shipment) && !!c.reason.trim(),
    "Проверьте количество возврата и причину",
  );
  let indices: number[],
    deviceIds: string[] = [];
  if (shipment.serials?.length) {
    const available = new Set(returnableSerials(s, shipment).map(serialKey));
    check(
      serials?.length === c.qty &&
        new Set(serials.map(serialKey)).size === c.qty &&
        serials.every((sn) => available.has(serialKey(sn))),
      "Выберите ещё не возвращённые серийные номера этой отгрузки",
    );
    indices = serials!.map((sn) => shipment.serials!.findIndex((v) => serialKey(v) === serialKey(sn)));
    deviceIds = serials!.map((sn) => {
      const d = s.devices.find(
        (d) => d.shipmentId === shipment.id && serialKey(d.serial) === serialKey(sn) && !d.returnedAt,
      );
      if (!d) throw new Error("Паспорт отгрузки не найден или уже возвращён");
      return d.id;
    });
  } else {
    check(!serials?.length, "В этой старой отгрузке серийные номера не зафиксированы");
    const start = shipment.qty - returnableQty(s, shipment);
    indices = Array.from({ length: c.qty }, (_, i) => start + i);
  }
  // Deterministic allocation of original shipment cost; full return exactly restores original cents.
  const cents = Math.round(shipment.value * 100),
    unit = Math.floor(cents / shipment.qty),
    remainder = cents % shipment.qty;
  const value = indices.reduce((sum, i) => sum + unit + (i < remainder ? 1 : 0), 0) / 100;
  checkValue(value);
  checkAddition(stockPosition(s, shipment.sku, returnWarehouse), c.qty, value);
  const movementId = id(),
    at = now();
  for (const d of s.devices.filter((d) => deviceIds.includes(d.id))) {
    d.returnedAt = at;
    d.returnMovementId = movementId;
    d.status = "Возвращено";
    d.history = [{ at, text: "Возвращено на склад · " + c.reason }, ...(d.history ?? [])].slice(0, 100);
  }
  a.movements.unshift({
    id: movementId,
    at,
    kind: "Возврат оборудования",
    sku: shipment.sku,
    warehouse: returnWarehouse,
    to: "",
    order: shipment.order,
    qty: c.qty,
    value,
    cost: 0,
    sourceMovementId: shipment.id,
    reason: c.reason,
    requestId: c.requestId,
    ...(serials ? { serials } : {}),
  });
  const o = s.orders.find((o) => o.id === shipment.order);
  if (o) o.history = appendHistory(o.history, "Возвращено оборудование · " + c.qty + " шт. · " + c.reason);
  return { entity: shipment.order, action: "Возврат оборудования · " + shipment.sku + " × " + c.qty };
}
