import { z } from "zod";
import type { Snapshot } from "./index";
import type { Item } from "./crm";
const text = z.string().trim().max(180),
  name = text.min(1),
  key = text.refine((x) => !(x in Object.prototype));
export const taskStates = ["Запланировано", "В работе", "Выполнено"] as const;
export const taskData = z.object({
  body: z.string().trim().min(1).max(1500),
  who: name,
  due: text,
  repeat: z.enum(["Нет", "Ежедневно", "Еженедельно", "Ежемесячно"]),
  watch: z.array(name).max(100),
  steps: z.array(z.object({ name, done: z.boolean() })).max(80),
  parent: key,
  link: key,
});
export const contactPerson = z.object({
  id: key,
  name,
  position: text,
  phone: text,
  email: z.string().email().or(z.literal("")),
});
export const devicePassport = z.object({
  customerId: name,
  model: name,
  serial: name,
  location: name,
  version: text,
  warranty: z.string().date().or(z.literal("")),
  status: z.enum(["Назначено", "В эксплуатации", "В ремонте", "Списано", "В сети", "Нет связи"]),
});
export const profileData = z.object({
  inn: text.regex(/^(?:\d{10}|\d{12})?$/),
  phone: text,
  contacts: z.string().max(3000),
  places: z.string().max(3000),
  notes: z.string().max(3000),
  people: z.array(contactPerson).max(50).optional(),
});
export const stockData = z.object({
  kind: z.enum(["Приход", "Перемещение", "Отгрузка"]),
  sku: name,
  qty: z.number().int().positive().max(100000),
  warehouse: name,
  to: text,
  order: key,
  cost: z.number().min(0).max(100000000),
  requestId: z.string().uuid().optional(),
  serials: z.array(name).max(100).optional(),
});
export const widgets = [
  "План продаж",
  "Сегодня",
  "Требуют внимания",
  "Документы",
  "Напоминания",
  "Команда",
  "Последние действия",
  "Сервис",
] as const;
export const deskSchema = z.object({
  plan: z.number().nonnegative().max(1e12),
  layout: z.array(z.enum(widgets)).max(8),
  wide: z.array(z.enum(widgets)).max(8),
  density: z.boolean(),
  left: z.number().min(200).max(310),
  right: z.number().min(280).max(490),
  second: z.number().min(160).max(280),
  favorites: z.array(name).max(30),
  autosave: z.boolean(),
});
export type Desk = z.infer<typeof deskSchema>;
export const defaultDesk: Desk = {
  plan: 0,
  layout: [...widgets],
  wide: ["Последние действия"],
  density: false,
  left: 232,
  right: 344,
  second: 202,
  favorites: [],
  autosave: true,
};
export const operationCommands = [
  z.object({ type: z.literal("renew"), id: name, date: z.string().date() }),
  z.object({ type: z.literal("runTimers") }),
  z.object({
    type: z.literal("taskSave"),
    id: key,
    data: taskData,
    stamp: text,
    reason: text.optional(),
  }),
  z.object({
    type: z.literal("taskState"),
    id: name,
    state: z.enum(taskStates),
    stamp: text,
    reason: text.optional(),
  }),
  z.object({ type: z.literal("customerDetails"), id: name, data: profileData }),
  z.object({ type: z.literal("stockMove"), data: stockData }),
  z.strictObject({
    type: z.literal("stockCount"),
    sku: name,
    warehouse: name,
    expectedQty: z.number().int().min(0),
    countedQty: z.number().int().min(0).max(100000),
    unitCost: z.number().min(0).max(100000000),
    reason: name,
    requestId: z.string().uuid(),
  }),
  z.strictObject({
    type: z.literal("stockReturn"),
    shipmentId: name,
    qty: z.number().int().positive().max(100),
    serials: z.array(name).max(100).optional(),
    reason: name,
    requestId: z.string().uuid(),
  }),
  z.strictObject({
    type: z.literal("stockReserve"),
    orderId: name,
    warehouse: name,
    qty: z.number().int().min(0).max(100000),
    expectedQty: z.number().int().min(0).max(100000),
  }),
  z.object({ type: z.literal("invoice"), id: name }),
  z.strictObject({ type: z.literal("requestInvoice"), id: name }),
  z.strictObject({ type: z.literal("demoOnlinePayment"), id: name }),
  z.object({ type: z.literal("transferStaff"), source: name, target: name }),
  z.object({ type: z.literal("saveDevice"), id: key, data: devicePassport }),
  z.object({ type: z.literal("linkCustomer"), id: name, target: name }),
  z.object({
    type: z.literal("settleOrder"),
    id: name,
    amount: z.number().positive().max(1e9).multipleOf(0.01),
    kind: z.enum(["Приход", "Возврат"]),
    reference: name,
  }),
  z.object({ type: z.literal("desk"), data: deskSchema }),
  z.object({ type: z.literal("pin"), id: name, pinned: z.boolean() }),
  z.object({ type: z.literal("undoStage"), id: name, stamp: name }),
] as const;
export type Operation = z.infer<(typeof operationCommands)[number]>;
export type Work = z.infer<typeof taskData>;
export type Contact = z.infer<typeof profileData>;
export type Movement = Omit<z.infer<typeof stockData>, "kind"> & {
  kind:
    | z.infer<typeof stockData>["kind"]
    | "Излишек"
    | "Недостача"
    | "Инвентаризация"
    | "Возврат оборудования"
    | "Комплектующая";
  reason?: string;
  expectedQty?: number;
  countedQty?: number;
  sourceMovementId?: string;
  at: string;
  id: string;
  value: number;
};
export type StockReservation = { orderId: string; sku: string; warehouse: string; qty: number };
export type ReservationEvent = StockReservation & { id: string; at: string; delta: number; reason: string };
export type Ops = {
  tasks: Item[];
  contacts: Record<string, Contact>;
  movements: Movement[];
  reservations?: StockReservation[];
  reservationEvents?: ReservationEvent[];
  invoices: {
    id: string;
    order: string;
    at: string;
    snapshot?: Pick<
      Snapshot["orders"][number],
      "customer" | "email" | "city" | "product" | "quantity" | "plan" | "services" | "amount"
    >;
  }[];
  desk: Desk;
  pinned: string[];
  customerAliases?: Record<string, string>;
  settlements?: Record<string, number>;
  payments: {
    source?: "manual" | "demo" | "legacy" | "subscription";
    reference?: string;
    period?: string;
    order: string;
    at: string;
    status: string;
    amount: number;
  }[];
};
export function ops(s: Snapshot): Ops {
  return (
    s.ops ?? {
      tasks: [],
      contacts: {},
      movements: [],
      invoices: [],
      desk: defaultDesk,
      pinned: [],
      payments: [],
    }
  );
}
export function tasks(s: Snapshot) {
  return [
    ...ops(s).tasks,
    ...Object.entries(s.crm?.records || {}).flatMap(([id, r]) =>
      r.items.filter((i) => i.kind === "Задача").map((i) => ({ ...i, link: "deals/" + id })),
    ),
  ];
}
export function balances(list: Movement[]) {
  const map = new Map<string, { sku: string; warehouse: string; qty: number; value: number }>();
  function adjust(sku: string, warehouse: string, qty: number, value: number) {
    const k = JSON.stringify([sku, warehouse]);
    const a = map.get(k) || { sku, warehouse, qty: 0, value: 0 };
    a.qty += qty;
    a.value = Math.round((a.value + value) * 100) / 100;
    map.set(k, a);
  }
  for (const m of list) {
    const sign = ["Приход", "Излишек", "Возврат оборудования"].includes(m.kind) ? 1 : -1;
    adjust(m.sku, m.warehouse, m.qty * sign, m.value * sign);
    if (m.kind === "Перемещение") adjust(m.sku, m.to, m.qty, m.value);
  }
  return [...map.values()];
}

export function monthlyPrice(s: Snapshot, o: Snapshot["orders"][number]) {
  return o.monthlyPrice ?? s.plans.find((p) => p.name + " · v" + p.version === o.plan)?.price;
}

export function paidAmount(s: Snapshot, o: Snapshot["orders"][number]) {
  return (
    ops(s).settlements?.[o.id] ??
    (o.payment === "Оплачено" ? (ops(s).invoices.find((i) => i.order === o.id)?.snapshot?.amount ?? o.amount) : 0)
  );
}
export function customerGroup(s: Snapshot, id: string) {
  const aliases = ops(s).customerAliases ?? {};
  const root = aliases[id] || id;
  return s.customers.filter((c) => c.id === root || aliases[c.id] === root);
}
