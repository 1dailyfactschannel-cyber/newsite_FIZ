import { stages, type Snapshot } from "./index";
import { closed, getCRM, type Row } from "./crm-view";
import { financeAmounts, paymentLedgerTotals } from "./finance";
import { ops } from "./operations";
import {
  activeOperatorLoads,
  lineDay,
  lineStatus,
  operatorLimit,
  operatorState,
  pendingOrders,
  queueReadiness,
  waitMinutes,
  type LineStatus,
} from "./operator-routing";

export type ReportPeriod = { from: string; to: string };
export type ReportTable = { title: string; head: string[]; values: (string | number)[][] };
export const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : null);
export const average = (values: number[]) =>
  values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null;
const moneyRound = (n: number) => Math.round(n * 100) / 100;

export function reportRange(period: ReportPeriod, timezone: string, now: number) {
  const valid = (day: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    Number.isFinite(Date.parse(day)) &&
    new Date(day).toISOString().slice(0, 10) === day;
  // Find the local midnight using the calendar date rather than a fixed UTC offset (DST-safe).
  const boundary = (day: string) => {
    const utc = Date.parse(day);
    let lo = utc - 36 * 3600000,
      hi = utc + 36 * 3600000;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (lineDay(new Date(mid).toISOString(), timezone) < day) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  if (!valid(period.from) || !valid(period.to) || period.from > period.to) return null;
  const start = boundary(period.from);
  const next = new Date(Date.parse(period.to) + 86400000).toISOString().slice(0, 10);
  const end = Math.min(boundary(next), now);
  return {
    start,
    end,
    includes: (at: string) => {
      const t = Date.parse(at);
      return Number.isFinite(t) && t >= start && t < end;
    },
  };
}
export function lineDurations(events: { at: string; status: LineStatus }[], start: number, end: number) {
  const totals = { online: 0, break: 0, offline: 0, unknown: 0 };
  let cursor = start,
    status: LineStatus | "unknown" = "unknown";
  for (const event of [...events]
    .reverse()
    .filter((e) => Number.isFinite(Date.parse(e.at)))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
    .map((e) => ({ ...e, time: Date.parse(e.at) }))) {
    if (event.time <= start) {
      status = event.status;
      continue;
    }
    if (event.time >= end) break;
    totals[status] += Math.max(0, event.time - cursor);
    cursor = event.time;
    status = event.status;
  }
  totals[status] += Math.max(0, end - cursor);
  return totals;
}
export function reportData(s: Snapshot, rows: Row[], period: ReportPeriod, now: number, owner = "all", source = "all") {
  const crm = getCRM(s),
    timezone = crm.config.timezone,
    range = reportRange(period, timezone, now);
  if (!range) return null;
  const matches = (r: Row) =>
    (owner === "all" || r.r.details.owner === owner) && (source === "all" || r.r.source === source);
  const scoped = rows.filter(matches),
    ids = new Set(scoped.map((r) => r.o.id));
  const cohort = scoped.filter((r) => range.includes(r.o.created));
  const won = cohort.filter((r) => r.o.stage === "Завершён");
  const lost = cohort.filter((r) => r.o.stage === "Отменён");
  const active = cohort.filter((r) => !closed(r.o) && !r.r.details.archived);
  const late = active.filter((r) => r.late);
  const completionMinutes = won
    .filter((r) => Date.parse(r.r.entered) > Date.parse(r.o.created) && Date.parse(r.r.entered) <= now)
    .map((r) => (Date.parse(r.r.entered) - Date.parse(r.o.created)) / 60000);
  // This is a cohort funnel; earlier stages are inferred from the highest known canonical stage.
  const canonical = stages.slice(0, -1);
  const furthest = (r: Row) =>
    Math.max(
      0,
      ...[stages.indexOf(r.o.stage), ...(r.r.visited ?? [])].filter(
        (i) => Number.isInteger(i) && i >= 0 && i < canonical.length,
      ),
    );
  const reached = canonical.map((_, i) => cohort.filter((r) => furthest(r) >= i).length);
  const funnel = canonical.map((stage, i) => ({
    stage,
    current: cohort.filter((r) => r.o.stage === stage).length,
    reached: reached[i],
    conversion: i ? percent(reached[i], reached[i - 1]) : null,
  }));
  const group = (key: (r: Row) => string, data = cohort) =>
    [...new Set(data.map(key))]
      .map((name) => {
        const part = data.filter((r) => key(r) === name),
          finished = part.filter((r) => r.o.stage === "Завершён").length;
        return {
          name: name || "Не указано",
          orders: part.length,
          finished,
          lost: part.filter((r) => r.o.stage === "Отменён").length,
          conversion: percent(finished, part.length),
          amount: moneyRound(part.reduce((sum, r) => sum + r.o.amount, 0)),
        };
      })
      .sort((a, b) => b.orders - a.orders || a.name.localeCompare(b.name));
  const ledger = ops(s),
    entries = ledger.payments.filter((p) => ids.has(p.order) && range.includes(p.at));
  const money = paymentLedgerTotals(s, entries);
  const cost = moneyRound(
    ledger.movements
      .filter((m) => (m.kind === "Отгрузка" || m.kind === "Комплектующая") && ids.has(m.order) && range.includes(m.at))
      .reduce((n, m) => n + m.value, 0),
  );
  const returnCost = moneyRound(
    ledger.movements
      .filter((m) => m.kind === "Возврат оборудования" && ids.has(m.order) && range.includes(m.at))
      .reduce((n, m) => n + m.value, 0),
  );
  const debt = moneyRound(
    scoped
      .filter((r) => !closed(r.o) && !r.r.details.archived)
      .reduce((sum, r) => sum + financeAmounts(s, r.o).remaining, 0),
  );
  const invoices = ledger.invoices.filter((i) => ids.has(i.order) && range.includes(i.at));
  const buckets = new Map<string, { orders: number; entries: typeof entries }>();
  const bucket = (at: string) => {
    const day = lineDay(at, timezone);
    let b = buckets.get(day);
    if (!b) {
      b = { orders: 0, entries: [] };
      buckets.set(day, b);
    }
    return b;
  };
  for (const r of cohort) bucket(r.o.created).orders++;
  for (const entry of entries) bucket(entry.at).entries.push(entry);
  const daily = [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, b]) => ({ day, orders: b.orders, ...paymentLedgerTotals(s, b.entries) }));
  const state = operatorState(crm),
    loads = activeOperatorLoads(s, crm),
    waiting = pendingOrders(s, crm);
  const sourceIds = new Set(rows.filter((r) => source === "all" || r.r.source === source).map((r) => r.o.id));
  const assignments = state.assignments.filter(
    (a) =>
      range.includes(a.at) &&
      (source === "all" || sourceIds.has(a.orderId)) &&
      (owner === "all" || a.employeeId === owner),
  );
  const people = crm.config.people
    .filter((p) => owner === "all" || p.id === owner)
    .map((p) => {
      const assigned = assignments.filter((a) => a.employeeId === p.id);
      const own = cohort.filter((r) => r.r.details.owner === p.id);
      const completed = own.filter((r) => r.o.stage === "Завершён").length;
      return {
        id: p.id,
        name: p.name,
        status: lineStatus(crm, p.id),
        active: loads.get(p.id) ?? 0,
        limit: operatorLimit(crm, p.id),
        readiness: queueReadiness(crm, p.id, now, loads),
        assigned: new Set(assigned.map((a) => a.orderId)).size,
        avgWait: average(
          assigned.flatMap((a) =>
            typeof a.waitMinutes === "number" && Number.isFinite(a.waitMinutes) ? [a.waitMinutes] : [],
          ),
        ),
        cohort: own.length,
        completed,
        conversion: percent(completed, own.length),
        late: own.filter((r) => !closed(r.o) && !r.r.details.archived && r.late).length,
        durations: lineDurations(
          state.history.filter((e) => e.employeeId === p.id),
          range.start,
          range.end,
        ),
      };
    });
  return {
    cohort,
    won,
    lost,
    active,
    late,
    conversion: percent(won.length, cohort.length),
    avgCycle: average(completionMinutes),
    funnel,
    group,
    money,
    cost,
    returnCost,
    debt,
    invoiceCount: invoices.length,
    daily,
    entries,
    people,
    assignments,
    waiting: waiting.length,
    oldestWait: waiting.length ? waitMinutes(waiting[0].created, now) : null,
    unassigned: active.filter((r) => !r.r.details.owner).length,
  };
}
