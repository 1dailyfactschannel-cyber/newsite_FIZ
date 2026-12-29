import { accessForEmployee } from "./operator-access";
import type { Config, CRM } from "./crm";
import type { Snapshot } from "./index";
import {
  defaultRouting,
  workScheduleSchema,
  weekdays,
  type WorkSchedule,
  type OperatorState,
  type LineStatus,
} from "./operator-line";
export * from "./operator-line";
export const routingConfig = (crm: CRM) => crm.config.routing ?? defaultRouting;
export const operatorState = (crm: CRM): OperatorState => crm.operators ?? { history: [], assignments: [] };
export function lineStatus(crm: CRM, id: string): LineStatus {
  return operatorState(crm).history.find((e) => e.employeeId === id)?.status ?? "offline";
}
export function lineEvent(crm: CRM, id: string) {
  return operatorState(crm).history.find((e) => e.employeeId === id);
}
export function configuredSchedule(p: Config["people"][number]): WorkSchedule | undefined {
  if (p.workSchedule) return p.workSchedule;
  const m = p.schedule
    .trim()
    .match(/^(Пн|Вт|Ср|Чт|Пт|Сб|Вс)(?:\s*[-–—]\s*(Пн|Вт|Ср|Чт|Пт|Сб|Вс))?\s+(\d\d:\d\d)\s*[-–—]\s*(\d\d:\d\d)$/i);
  if (!m) return undefined;
  const day = (v: string) => weekdays.findIndex((d) => d.toLowerCase() === v.toLowerCase()) + 1;
  const start = day(m[1]),
    end = m[2] ? day(m[2]) : start;
  const days: number[] = [];
  for (let i = start; ; i = (i % 7) + 1) {
    days.push(i);
    if (i === end) break;
  }
  const parsed = workScheduleSchema.safeParse({ days, start: m[3], end: m[4] });
  return parsed.success ? parsed.data : undefined;
}
export function scheduleLabel(s?: WorkSchedule) {
  return s?.days.length
    ? s.days
        .slice()
        .sort((a, b) => a - b)
        .map((d) => weekdays[d - 1])
        .join(", ") +
        " " +
        s.start +
        "–" +
        s.end
    : "График не задан";
}
const minute = (v: string) => Number(v.slice(0, 2)) * 60 + Number(v.slice(3));
export function inSchedule(p: Config["people"][number], timezone: string, at: number) {
  const s = configuredSchedule(p);
  if (!s?.days.length) return false;
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(at));
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
    const day = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(get("weekday")) + 1;
    const time = Number(get("hour")) * 60 + Number(get("minute")),
      start = minute(s.start),
      end = minute(s.end);
    if (start === end) return s.days.includes(day);
    if (start < end) return s.days.includes(day) && time >= start && time < end;
    return (s.days.includes(day) && time >= start) || (s.days.includes(((day + 5) % 7) + 1) && time < end);
  } catch {
    return false;
  }
}
export function operatorBlockReason(crm: CRM, id: string, at: number) {
  const p = crm.config.people.find((x) => x.id === id);
  if (!p?.active) return "Отключён";
  if (p.id !== "me" && !accessForEmployee(crm.config, p).actions.includes("queue")) return "Нет права принимать заявки";
  const status = lineStatus(crm, id);
  if (status !== "online") return status === "break" ? "Перерыв" : "Не в сети";
  if (!inSchedule(p, crm.config.timezone, at)) return "Вне графика";
}
export function eligibleOperator(crm: CRM, id: string, at: number) {
  return !operatorBlockReason(crm, id, at);
}
// The CRM record is authoritative. Legacy orders without a record use their saved manager.
function orderOwner(o: Snapshot["orders"][number], crm: CRM) {
  return crm.records[o.id]?.details.owner ?? crm.config.people.find((p) => p.name === o.manager)?.id;
}
export function activeOperatorLoads(s: Snapshot, crm: CRM) {
  const loads = new Map<string, number>();
  for (const order of s.orders) {
    if (order.stage === "Завершён" || order.stage === "Отменён" || crm.records[order.id]?.details.archived) continue;
    const owner = orderOwner(order, crm);
    if (owner) loads.set(owner, (loads.get(owner) ?? 0) + 1);
  }
  return loads;
}
export function operatorLimit(crm: CRM, id: string) {
  return crm.config.people.find((p) => p.id === id)?.queueLimit ?? routingConfig(crm).activeLimit ?? 0;
}
export function operatorHasCapacity(crm: CRM, id: string, loads: ReadonlyMap<string, number>) {
  const limit = operatorLimit(crm, id);
  return limit === 0 || (loads.get(id) ?? 0) < limit;
}
export function pendingOrders(s: Snapshot, crm: CRM) {
  return s.orders
    .filter((o) => o.stage === "Новая заявка" && !crm.records[o.id]?.details.archived && !orderOwner(o, crm))
    .sort((a, b) => a.created.localeCompare(b.created) || a.id.localeCompare(b.id));
}
export function queueMembers(crm: CRM) {
  const q = routingConfig(crm);
  return q.mode === "fixed" ? [q.fixed] : q.members;
}
export function queueReadiness(crm: CRM, id: string, at: number, loads: ReadonlyMap<string, number>) {
  if (!routingConfig(crm).enabled) return "Очередь выключена";
  if (!queueMembers(crm).includes(id)) return "Не в очереди";
  return operatorBlockReason(crm, id, at) ?? (operatorHasCapacity(crm, id, loads) ? "Доступен" : "Лимит достигнут");
}
export function waitMinutes(created: string, at: number) {
  return Math.max(0, Math.floor((at - Date.parse(created)) / 60000));
}
export function nextOperator(crm: CRM, at: number, loads: ReadonlyMap<string, number>) {
  const q = routingConfig(crm);
  if (!q.enabled) return undefined;
  const pool = queueMembers(crm);
  const available = (id: string) => eligibleOperator(crm, id, at) && operatorHasCapacity(crm, id, loads);
  if (q.mode === "priority_fill") return pool.find(available);
  if (q.mode === "least_loaded")
    return pool
      .filter(available)
      .reduce<
        string | undefined
      >((best, id) => (best === undefined || (loads.get(id) ?? 0) < (loads.get(best) ?? 0) ? id : best), undefined);
  const last = pool.indexOf(operatorState(crm).lastAssigned ?? "");
  for (let offset = 1; offset <= pool.length; offset++) {
    const id = pool[(last + offset) % pool.length];
    if (available(id)) return id;
  }
}
export function queueCanDispatch(s: Snapshot, crm: CRM, at: number) {
  return pendingOrders(s, crm).length > 0 && !!nextOperator(crm, at, activeOperatorLoads(s, crm));
}
export function lineDate(at: string, timezone: string) {
  return new Intl.DateTimeFormat("ru-RU", { timeZone: timezone, dateStyle: "short", timeStyle: "medium" }).format(
    new Date(at),
  );
}
export function lineDay(at: string, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(at));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return get("year") + "-" + get("month") + "-" + get("day");
}
