import { complete } from "./tasks";
import { stages, ticketStages, type Snapshot, type Order } from "../../../packages/contracts";
import { type CrmCommand, type Config, type CRM, events } from "../../../packages/contracts/crm";
import {
  getCRM,
  record,
  columnFor,
  rowFor,
  split,
  closed,
  formsReviewed,
  visible,
  validateFields,
  validateMove,
  ruleIssue,
} from "../../../packages/contracts/crm-view";
import { now, appendHistory } from "./rules";
const uid = () => crypto.randomUUID();
function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message);
}
function validateConfig(c: Config, s: Snapshot, crm: CRM) {
  for (const list of [
    c.columns,
    c.people,
    c.fields,
    c.blocks,
    c.filters,
    c.priorities,
    c.rules,
    c.service,
    c.roles,
    c.registry,
  ])
    check(new Set(list.map((x) => x.id)).size === list.length, "Повтор идентификатора");
  check(
    stages.every((stage) => c.columns.some((x) => x.stage === stage)) &&
      ticketStages.every((stage) => c.service.some((x) => x.stage === stage)),
    "Сохраните все системные этапы",
  );
  check(
    c.people[0].id === "me" && c.people[0].active && c.people[0].role === "Администратор",
    "Сохраните владельца пространства",
  );
  c.people[0].name = c.name;
  if (c.routing?.enabled) {
    const q = c.routing;
    check(
      q.mode === "fixed"
        ? c.people.some((p) => p.id === q.fixed && p.active)
        : q.members.length > 0 && q.members.every((id) => c.people.some((p) => p.id === id && p.active)),
      "Выберите активных сотрудников очереди",
    );
  }
  check(
    new Set(c.roles.map((r) => r.name)).size === c.roles.length &&
      c.roles.some((r) => r.id === "admin" && r.name === "Администратор"),
    "Проверьте уникальность ролей и роль администратора",
  );
  check(
    new Set(c.departments.map((d) => d.trim().toLowerCase())).size === c.departments.length &&
      c.departments.every((d) => d.trim()),
    "Отделы должны быть уникальными",
  );
  check(
    c.people.every((p) => c.roles.some((r) => r.name === p.role) && c.departments.includes(p.department)),
    "У каждого сотрудника должен быть существующий отдел и роль",
  );
  check(
    c.priorities.some((x) => x.id === c.defaultPriority),
    "Выберите основной приоритет",
  );
  check(
    c.fields.every((f) => c.blocks.some((b) => b.id === f.block)),
    "Сначала перенесите поля блока",
  );
  check(
    c.columns.every(
      (x) =>
        split(x.required).every((id) => c.fields.some((f) => f.id === id)) &&
        split(x.allowed).every((id) => c.columns.some((col) => col.id === id)),
    ),
    "Проверьте обязательные поля и переходы",
  );
  for (const o of s.orders) {
    const r = crm.records[o.id] ?? record(o, crm.config);
    const old = columnFor(o, r, crm.config);
    check(
      c.columns.some((x) => x.id === old.id && x.stage === o.stage),
      "Сначала перенесите заявки из столбца " + old.name,
    );
    check(
      c.priorities.some((x) => x.id === r.details.priority),
      "Приоритет используется в заявке " + o.id,
    );
    check(
      !r.details.owner || c.people.some((p) => p.id === r.details.owner && p.active),
      "Сначала передайте заявки сотрудника",
    );
  }
  try {
    new Intl.DateTimeFormat("ru", { timeZone: c.timezone });
  } catch {
    throw new Error("Проверьте часовой пояс");
  }
}
export function automate(s: Snapshot, o: Order, event: (typeof events)[number], body: string) {
  const crm = (s.crm ??= getCRM(s)),
    c = crm.config,
    r = (crm.records[o.id] ??= record(o, c));
  r.updated = now();
  r.revision++;
  const alert = (msg: string) => {
    crm.alerts.unshift({
      id: uid(),
      order: o.id,
      body: msg,
      at: now(),
      read: false,
    });
    crm.alerts.splice(200);
  };
  if (!c.muted.includes(event)) alert(body);
  let executed = 0;
  for (const rule of c.rules) {
    if (ruleIssue(rule, event, rowFor(s, o, crm, Date.now()).cells)) continue;
    // Routing owns automatic initial assignment when enabled. Other rules remain active.
    if (
      c.routing?.enabled &&
      (event === "Новая заявка" || o.stage === "Новая заявка") &&
      ["Назначить", "Распределить по нагрузке"].includes(rule.action)
    )
      continue;
    executed++;
    const active = c.people.filter((p) => p.active);
    const load = (id: string) => s.orders.filter((x) => !closed(x) && crm.records[x.id]?.details.owner === id).length;
    if (rule.action === "Уведомить") alert(rule.target);
    else if (rule.action === "Добавить задачу")
      r.items.unshift({
        id: uid(),
        body: rule.target,
        who: r.details.owner,
        due: "",
        repeat: "Нет",
        created: now(),
        done: false,
        kind: "Задача",
      });
    else if (rule.action === "Установить приоритет") {
      const p = c.priorities.find((p) => p.name === rule.target);
      if (p) r.details.priority = p.id;
    } else {
      const person =
        rule.action === "Назначить"
          ? active.find((p) => p.name === rule.target)
          : active.filter((p) => p.department === rule.target).sort((a, b) => load(a.id) - load(b.id))[0];
      if (person) {
        r.details.owner = person.id;
        o.manager = person.name;
      }
    }
    r.log.unshift({ at: now(), text: "Автоматизация · " + rule.name });
  }
  return executed;
}
export function move(s: Snapshot, o: Order, id: string, actorRole?: string) {
  const crm = (s.crm ??= getCRM(s)),
    c = crm.config,
    r = (crm.records[o.id] ??= record(o, c));
  const from = columnFor(o, r, c);
  const to = validateMove(s, o, id, actorRole);
  if (from.id === id) return;
  r.visited = [...new Set([...(r.visited || []), stages.indexOf(o.stage)])];
  r.undo = {
    stamp: uid(),
    rev: r.revision + 1,
    column: from.id,
    entered: r.entered,
    version: crm.version,
  };
  o.stage = to.stage;
  r.column = id;
  r.entered = now();
  o.history = appendHistory(o.history, "Этап: " + to.name);
  const executed = automate(s, o, "Этап изменён", "Новый этап · " + to.name);
  const finished = to.stage === "Завершён" ? automate(s, o, "Заявка завершена", "Завершена · " + o.customer) : 0;
  if (executed || finished) delete r.undo;
  else r.undo.rev = r.revision;
}
export function applyCRM(s: Snapshot, cmd: CrmCommand, employee?: Config["people"][number]) {
  const crm = (s.crm ??= getCRM(s)),
    c = crm.config;
  if (cmd.type === "setBankStatus") {
    const order = s.orders.find((o) => o.id === cmd.id);
    check(order, "Заявка не найдена");
    const r = crm.records[order.id] ?? record(order, c);
    return applyCRM(
      s,
      {
        type: "editCRM",
        id: cmd.id,
        revision: cmd.revision,
        details: { ...r.details, values: { ...r.details.values }, bankStatus: cmd.bankStatus },
        reason: "Статус банка",
      },
      employee,
    );
  }
  if (cmd.type === "configureCRM") {
    check(crm.version === cmd.version, "Настройки уже изменились. Обновите страницу");
    validateConfig(cmd.config, s, crm);
    for (const o of s.orders) {
      const r = (crm.records[o.id] ??= record(o, c));
      r.column = columnFor(o, r, c).id;
      if (r.details.owner) o.manager = cmd.config.people.find((p) => p.id === r.details.owner)!.name;
      for (const f of cmd.config.fields) r.details.values[f.id] ??= f.initial;
    }
    crm.previous = [c, ...crm.previous].slice(0, 4);
    crm.config = cmd.config;
    crm.version++;
    return { entity: "CRM", action: "Настройки CRM · версия " + crm.version };
  }
  if (cmd.type === "readCRM") {
    for (const a of crm.alerts) if (cmd.id === "all" || a.id === cmd.id) a.read = true;
    return { entity: "CRM", action: "Прочитаны уведомления" };
  }
  if (cmd.type === "replyCRM") {
    const t = s.tickets.find((t) => t.id === cmd.id);
    check(t && t.status !== "Закрыта", "Обращение недоступно");
    (t.messages ??= []).push({
      id: uid(),
      text: cmd.body,
      author: "Поддержка",
      created: now(),
    });
    t.history = appendHistory(t.history, "Ответ поддержки · " + cmd.body);
    return { entity: t.id, action: "Ответ в чате" };
  }
  const o = s.orders.find((x) => x.id === cmd.id);
  check(o, "Заявка не найдена");
  const r = (crm.records[o.id] ??= record(o, c));
  let action = "Изменены параметры";
  if (cmd.type === "moveCRM") {
    move(s, o, cmd.column, employee?.role);
    if (o.stage === "Отменён") r.loss = cmd.reason;
    return { entity: o.id, action: "Этап · " + columnFor(o, r, c).name };
  }
  if (cmd.type === "editCRM") {
    check(cmd.revision === r.revision, "Заявка изменилась. Откройте её заново");
    const d = cmd.details,
      old = r.details,
      p = c.people.find((p) => p.id === d.owner && p.active);
    check(!d.owner || p, "Ответственный недоступен");
    check(!d.due || Number.isFinite(Date.parse(d.due)), "Некорректный срок");
    check(
      c.priorities.some((x) => x.id === d.priority),
      "Неизвестный приоритет",
    );
    check(!d.archived || closed(o), "В архив можно поместить только закрытую заявку");
    for (const f of c.fields)
      if (f.readonly || !visible(f, d.values, c) || f.type === "Вычисление") d.values[f.id] = old.values[f.id] || "";
    if (old.bankStatus !== d.bankStatus) check(o.stage !== "Отменён", "Заявка отменена");
    if (
      o.requiresInvoice &&
      old.bankStatus !== d.bankStatus &&
      ["На проверке", "Одобрено", "Отклонено", "Подключено"].includes(d.bankStatus)
    ) {
      check(o.payment === "Оплачено" && formsReviewed(s, o.id), "Сначала оплатите заказ и примите все документы");
      if (["Одобрено", "Отклонено"].includes(d.bankStatus))
        check(old.bankStatus === "На проверке", "Сначала отметьте отправку документов в банк");
      if (d.bankStatus === "Подключено") check(old.bankStatus === "Одобрено", "Сначала отметьте одобрение банка");
    }
    r.details = d;
    validateFields(c, r, columnFor(o, r, c).id);
    const labels: Record<string, string> = {
      owner: "Ответственный",
      priority: "Приоритет",
      bankStatus: "Статус банка",
      due: "Срок",
      delivery: "Доставка",
      tracking: "Трек",
      serial: "Серийный номер",
      phone: "Телефон",
      inn: "ИНН",
      tags: "Теги",
      watchers: "Наблюдатели",
      archived: "Архив",
    };
    const flat = (x: typeof d): Record<string, string> => ({
      ...x.values,
      ...Object.fromEntries(
        Object.entries(x)
          .filter(([k]) => k !== "values")
          .map(([k, v]) => [k, String(v)]),
      ),
    });
    const before = flat(old),
      after = flat(d),
      display = (v: string) =>
        c.people.find((x) => x.id === v)?.name || c.priorities.find((x) => x.id === v)?.name || v || "—";
    const changes = Object.keys(after)
      .filter((k) => before[k] !== after[k])
      .map(
        (k) =>
          (labels[k] || c.fields.find((x) => x.id === k)?.name || k) +
          " · " +
          display(before[k]) +
          " → " +
          display(after[k]),
      );
    if (old.owner !== d.owner) {
      o.manager = p?.name || "Не назначен";
      action = "Передача · " + o.manager;
      automate(s, o, "Передача", action);
    }
    if (d.bankStatus === "Одобрено" && old.bankStatus !== d.bankStatus)
      automate(s, o, "Банк одобрил", "Банк одобрил · " + o.customer);
    if (d.delivery !== old.delivery) o.delivery = d.delivery;
    r.log.unshift({
      at: now(),
      text: [...changes, cmd.reason].filter(Boolean).join(" · ") || action,
    });
  } else if (cmd.type === "addCRM") {
    const i = cmd.item;
    check(i.body.trim(), "Укажите текст");
    check(i.kind !== "Напоминание" || i.due, "Укажите время");
    check(!i.due || Number.isFinite(Date.parse(i.due)), "Проверьте срок");
    check(!i.who || c.people.some((x) => x.id === i.who && x.active), "Сотрудник недоступен");
    r.items.unshift({
      ...i,
      author: employee?.id ?? "me",
      id: uid(),
      created: now(),
      done: false,
    });
    action = i.kind + " · " + i.body;
    if (i.kind !== "Напоминание") automate(s, o, i.kind, action);
    if (c.people.some((p) => i.body.includes("@" + p.name))) automate(s, o, "Упоминание", action);
  } else {
    const item = r.items.find((i) => i.id === cmd.itemId);
    check(item && !item.done, "Поручение уже закрыто");
    complete(s, r.items, item);
    action = "Выполнено · " + item.body;
  }
  r.revision++;
  r.updated = now();
  if (cmd.type !== "editCRM") r.log.unshift({ at: now(), text: action });
  return {
    entity: o.id,
    action: cmd.type === "editCRM" ? action : "Обновлена активность заявки",
  };
}
