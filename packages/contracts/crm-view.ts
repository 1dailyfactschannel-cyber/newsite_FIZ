import { serviceEligible, subscriptionState } from "./lifecycle";
import { paymentStatusLabel } from "./payment";
import { stages, type Stage, type Order, type Document, type Snapshot } from "./index";
import { defaults, type Config, type CRM, type RecordData, type Extra, type Filter } from "./crm";
export const split = (v: string) =>
  v
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
export const closed = (o: Order) => ["Завершён", "Отменён"].includes(o.stage);
export const getCRM = (s: Snapshot): CRM =>
  s.crm ?? {
    config: defaults(),
    previous: [],
    version: 0,
    records: {},
    alerts: [],
  };
export function record(o: Order, c: Config): RecordData {
  return {
    revision: 0,
    updated: o.created,
    entered: o.created,
    source: "Сайт",
    items: [],
    log: [],
    details: {
      archived: false,
      owner: c.people.find((p) => p.name === o.manager)?.id || "",
      priority: c.defaultPriority,
      due: "",
      tags: "",
      watchers: "",
      bankStatus: "",
      delivery: o.delivery,
      tracking: "",
      serial: "",
      phone: "",
      inn: "",
      values: Object.fromEntries(c.fields.map((f) => [f.id, f.initial])),
    },
  };
}
export function columnFor(o: Order, r: RecordData, c: Config) {
  return c.columns.find((x) => x.id === r.column && x.stage === o.stage) ?? c.columns.find((x) => x.stage === o.stage)!;
}
export function visible(f: Extra, values: Record<string, string>, c: Config) {
  const [id, value] = f.condition.split("=");
  return f.visible && (!f.role || f.role === c.people[0].role) && (!id || values[id] === value);
}
export const builtins: Record<string, string> = {
  all: "Все заявки",
  mine: "Мои заявки",
  new: "Новые",
  free: "Без ответственного",
  active: "Активные",
  attention: "Требуют внимания",
  late: "Просроченные",
  today: "На сегодня",
  remind: "Напоминания",
  waiting: "Ожидают клиента",
  unpaid: "Ожидают оплаты",
  docs: "Документы на проверке",
  idle: "Без активности",
  watch: "Под наблюдением",
  closed: "Закрытые",
  won: "Завершённые",
  lost: "Отменённые",
  archive: "Архив",
};
export function rowFor(s: Snapshot, o: Order, crm: CRM, time: number) {
  const c = crm.config,
    r = crm.records[o.id] ?? record(o, c),
    d = r.details,
    col = columnFor(o, r, c),
    priority = c.priorities.find((x) => x.id === d.priority) ?? c.priorities[0];
  const docs = s.documents.filter((x) => x.orderId === o.id),
    tasks = r.items.filter((i) => !i.done && i.kind !== "Комментарий"),
    next = tasks.filter((i) => i.due).sort((a, b) => a.due.localeCompare(b.due))[0];
  const age = Math.floor((time - Date.parse(r.entered)) / 3600000),
    idle = Math.floor((time - Date.parse(r.updated)) / 3600000);
  const due = d.due || (priority.hours ? new Date(Date.parse(o.created) + priority.hours * 3600000).toISOString() : "");
  const late =
    !closed(o) &&
    (Date.parse(due) < time ||
      Date.parse(next?.due) < time ||
      !!(col.hours && age >= col.hours) ||
      !!(o.stage === "Новая заявка" && priority.response && time - Date.parse(o.created) > priority.response * 60000));
  const cells: Record<string, string> = {
    ...d.values,
    customer: o.customer,
    product: o.product + " × " + o.quantity,
    amount: String(o.amount),
    manager: c.people.find((p) => p.id === d.owner)?.name || o.manager,
    priority: priority.name,
    bank: o.bank?.name || "",
    payment: o.payment,
    city: o.city,
    tags: d.tags,
    due,
    next: next ? next.body : "",
    docs: docs.filter((x) => x.status === "Принят").length + "/" + docs.length,
    tasks: String(tasks.length),
    source: r.source,
    stage: col.name,
    created: o.created,
    email: o.email,
    idle: String(idle),
    age: String(age),
    chat: String(s.tickets.filter((t) => t.orderId === o.id).reduce((a, t) => a + (t.messages?.length || 0), 0)),
  };
  for (const f of c.fields)
    if (f.type === "Вычисление") {
      const [a, b] = split(f.options);
      cells[f.id] = String((Number(cells[a]) || 0) * (Number(cells[b]) || 0));
    }
  const date = (v: number) => new Date(v).toLocaleDateString("ru-RU", { timeZone: c.timezone });
  const review = docs.some((x) => x.status === "На проверке");
  const flags: Record<string, boolean> = {
    all: true,
    mine: d.owner === "me",
    new: o.stage === "Новая заявка",
    free: !d.owner,
    active: !closed(o),
    attention: !closed(o) && (late || review || !d.owner),
    late,
    today: [due, ...tasks.map((i) => i.due)].some((v) => v && date(Date.parse(v)) === date(time)),
    remind: tasks.some((i) => i.kind === "Напоминание"),
    waiting: docs.some((x) => /заполнения|доработке/.test(x.status)),
    unpaid: o.payment === "Не оплачено" && !closed(o),
    docs: review,
    idle: idle >= 48 && !closed(o),
    watch: split(d.watchers).includes("me"),
    closed: closed(o),
    won: o.stage === "Завершён",
    lost: o.stage === "Отменён",
    archive: d.archived,
  };
  function matches(f: Filter) {
    const test = (cond: Filter["conditions"][number]) => {
      const a = cells[cond.field] || "",
        b = cond.value === "@me" ? c.name : cond.value,
        n = Date.parse(a);
      switch (cond.op) {
        case "=":
          return a === b;
        case "≠":
          return a !== b;
        case "содержит":
          return a.toLowerCase().includes(b.toLowerCase());
        case "пусто":
          return !a;
        case ">":
          return isNaN(+a) ? a > b : +a > +b;
        case "<":
          return isNaN(+a) ? a < b : +a < +b;
        case "сегодня":
          return date(n) === date(time);
        case "вчера":
          return date(n) === date(time - 86400000);
        case "за 7 дней":
          return n <= time && n >= time - 604800000;
      }
    };
    return f.all ? f.conditions.every(test) : f.conditions.some(test);
  }
  for (const f of c.filters) flags[f.id] = matches(f);
  return {
    o,
    r,
    paymentDisplay: paymentStatusLabel(o, s),
    cells,
    flags,
    col,
    priority,
    docs,
    next,
    late,
    belongs: (id: string) => !!flags[id] && (!d.archived || id === "archive"),
  };
}
export type Row = ReturnType<typeof rowFor>;
export function timedEvents(s: Snapshot, time: number) {
  const crm = getCRM(s);
  const active = new Set(crm.config.rules.filter((x) => x.enabled).map((x) => x.event));
  return s.orders.flatMap((o) => {
    const r = crm.records[o.id],
      events: {
        event: "Срок нарушен" | "Продление подписки" | "Напоминание";
        key: string;
      }[] = [];
    if (!r || r.details.archived) return [];
    if (active.has("Срок нарушен") && rowFor(s, o, crm, time).late)
      events.push({
        event: "Срок нарушен",
        key: "late/" + r.entered + "/" + r.details.due,
      });
    const billing = Date.parse(o.nextBillingOn || "");
    if (
      active.has("Продление подписки") &&
      billing >= time - 86400000 &&
      billing <= time + 7 * 86400000 &&
      serviceEligible(o) &&
      subscriptionState(o) === "active"
    )
      events.push({
        event: "Продление подписки",
        key: "bill/" + o.nextBillingOn,
      });
    if (active.has("Напоминание"))
      for (const i of r.items)
        if (i.kind === "Напоминание" && !i.done && Date.parse(i.due) <= time)
          events.push({ event: "Напоминание", key: i.id });
    return events.filter((e) => !r.fired?.includes(e.key)).map((e) => ({ ...e, o, r }));
  });
}

function check(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}
export function orderTransition(from: Stage, to: Stage) {
  if (from === to) return;
  if (from === "Завершён" || from === "Отменён") throw new Error("Закрытый заказ нельзя переместить");
  if (to === "Отменён") return;
  if (!stages.includes(to) || Math.abs(stages.indexOf(to) - stages.indexOf(from)) !== 1)
    throw new Error("Перемещайте заказ на соседний этап");
}
export function validateFields(c: Config, r: RecordData, column: string) {
  const values = r.details.values;
  for (const f of c.fields) {
    if (!visible(f, values, c) || f.type === "Вычисление") continue;
    const v = values[f.id] || "";
    if (
      f.required ||
      f.stage === column ||
      split(c.columns.find((x) => x.id === column)?.required || "").includes(f.id)
    )
      check(v.trim(), "Заполните поле «" + f.name + "»");
    if (!v) continue;
    const fail = "Проверьте поле «" + f.name + "»";
    if (["Процент", "Число", "Сумма"].includes(f.type))
      check(Number.isFinite(+v) && (f.type !== "Процент" || (+v >= 0 && +v <= 100)), fail);
    if (["Список", "Справочник", "Множественный выбор"].includes(f.type))
      check(
        split(v).every((x) => split(f.options).includes(x)),
        fail,
      );
    if (f.type === "Email") check(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), fail);
    if (f.type === "Ссылка") check(/^https?:\/\//.test(v), fail);
    if (f.type === "Файл") check(v.startsWith("/api/media/"), fail);
  }
}

export function validateMove(s: Snapshot, o: Order, id: string, actorRole?: string) {
  const crm = getCRM(s),
    c = crm.config,
    r = crm.records[o.id] ?? record(o, c);
  const from = columnFor(o, r, c),
    to = c.columns.find((x) => x.id === id);
  check(to, "Столбец не найден");
  if (from.id === id) return to;
  check(!closed(o) && !r.details.archived, "Заявка закрыта");
  check(!from.allowed || split(from.allowed).includes(id), "Переход не разрешён настройками");
  check(!to.role || to.role === (actorRole ?? c.people[0].role), "Этап недоступен для этой роли");
  const digital = /softpos|android/i.test(o.product);
  if (
    !(
      digital &&
      ((o.stage === "Ожидает оплату" && to.stage === "Подключение") ||
        (o.stage === "Подключение" && to.stage === "Ожидает оплату"))
    )
  )
    orderTransition(o.stage, to.stage);
  if (to.paidOnly || ["Комплектация", "Доставка", "Подключение", "Завершён"].includes(to.stage))
    check(o.payment === "Оплачено", "Сначала подтвердите оплату");
  if (to.limit)
    check(
      s.orders.filter(
        (x) => columnFor(x, crm.records[x.id] ?? record(x, c), c).id === id && !crm.records[x.id]?.details.archived,
      ).length < to.limit,
      "Достигнут лимит столбца",
    );
  if (o.requiresInvoice && to.id === "bank2") check(formsReviewed(s, o.id), "Сначала проверьте все анкеты и документы");
  validateFields(c, r, id);
  return to;
}
export function formsReviewed(s: Snapshot, orderId: string) {
  const required = s.documents.filter((d) => d.orderId === orderId && d.form);
  return required.length > 0 && required.every((d) => d.status === "Принят");
}
/** Shared preflight; Core API validates again against the current snapshot. */
export function finalDocumentIssue(
  s: Snapshot,
  order: Order,
  kind: NonNullable<Document["finalFile"]>["kind"],
): string {
  if (order.stage === "Отменён") return "Заявка отменена";
  if (order.payment !== "Оплачено") return "Итоговые документы выдаются после полной оплаты";
  // A receipt confirms payment and must not wait for the bank. Legacy orders keep their existing workflow.
  if (!order.requiresInvoice || kind === "receipt") return "";
  if (!formsReviewed(s, order.id)) return "Сначала примите все назначенные документы";
  const status = s.crm?.records[order.id]?.details.bankStatus;
  if (status !== "Одобрено" && status !== "Подключено") return "Сначала отметьте одобрение банка";
  return "";
}

export function moveIssue(s: Snapshot, o: Order, column: string) {
  try {
    validateMove(s, o, column);
    return "";
  } catch (e) {
    return e instanceof Error ? e.message : "Переход недоступен";
  }
}

export function ruleIssue(rule: Config["rules"][number], event: string, cells: Record<string, string>) {
  if (!rule.enabled) return "Правило отключено";
  if (rule.event !== event) return "Другое событие";
  if (rule.conditions?.length) {
    const test = (cond: NonNullable<typeof rule.conditions>[number]) => {
      const a = cells[cond.field] || "",
        b = cond.value;
      return cond.op === "="
        ? a === b
        : cond.op === "≠"
          ? a !== b
          : cond.op === "пусто"
            ? !a
            : a.toLowerCase().includes(b.toLowerCase());
    };
    if (!(rule.matchAll === false ? rule.conditions.some(test) : rule.conditions.every(test)))
      return "Условие не выполнено";
  } else if (rule.value && cells[rule.field] !== rule.value) return "Условие не выполнено";
  return "";
}
