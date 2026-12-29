import { nextBillingDate, subscriptionState, serviceRevision } from "../../../packages/contracts/lifecycle";
import type { Snapshot } from "../../../packages/contracts";
import { financeAmounts, invoiceIssue, settlementAvailability } from "../../../packages/contracts/finance";
import type { Item } from "../../../packages/contracts/crm";
import { tasks, ops, monthlyPrice, paidAmount, type Operation } from "../../../packages/contracts/operations";
import { record, getCRM, timedEvents, columnFor, validateFields } from "../../../packages/contracts/crm-view";
import { moveStock, reserveStock, countStock, returnStock } from "./inventory";
import { automate } from "./crm";
import { complete } from "./tasks";
import { now, appendHistory } from "./rules";
const uid = () => crypto.randomUUID();
function check(v: unknown, msg: string): asserts v {
  if (!v) throw new Error(msg);
}
export function operate(s: Snapshot, c: Operation) {
  const a = (s.ops ??= ops(s));
  const crm = (s.crm ??= getCRM(s));
  const order = (id: string) => {
    const o = s.orders.find((x) => x.id === id);
    check(o, "Заявка не найдена");
    return o;
  };
  const result = (entity: string, action: string) => ({ entity, action });
  switch (c.type) {
    case "renew": {
      const o = order(c.id);
      const amount = monthlyPrice(s, o);
      check(o.payment === "Оплачено" && o.stage !== "Отменён", "Подписка недоступна");
      check(subscriptionState(o) === "active", "Подписка приостановлена или отменена");
      check(!!c.date && /^\d{4}-\d{2}-\d{2}$/.test(c.date), "Укажите дату продления");
      check(amount !== undefined && amount > 0, "Стоимость тарифа не определена");
      check(o.nextBillingOn === c.date, "Дата продления изменилась");
      check(!a.payments.some((p) => p.order === o.id && p.period === c.date), "Период уже оплачен");
      o.billingAnchorDay ??= Number(c.date.slice(8, 10));
      o.nextBillingOn = nextBillingDate(c.date, o.billingAnchorDay);
      o.serviceRevision = serviceRevision(o) + 1;
      a.payments.unshift({
        order: o.id,
        period: c.date,
        status: "Подписка",
        source: o.paymentMethod === "demo_online" ? "demo" : "subscription",
        at: now(),
        amount,
      });
      const action = "Продление подписки · " + c.date + " · " + amount + " ₽";
      o.history = appendHistory(o.history, action);
      return result(o.id, action);
    }
    case "runTimers": {
      const due = timedEvents(s, Date.now());
      for (const { o, r, key, event } of due) {
        (r.fired ??= []).push(key);
        automate(s, o, event, event + " · " + o.customer);
      }
      return result("CRM", "Обработано событий по времени · " + due.length);
    }
    case "desk":
      check(new Set(c.data.layout).size === c.data.layout.length, "Повтор виджета");
      a.desk = c.data;
      return result("desk", "Настроено рабочее место");
    case "pin":
      order(c.id);
      a.pinned = a.pinned.filter((x) => x !== c.id);
      if (c.pinned) a.pinned.unshift(c.id);
      return result(c.id, c.pinned ? "Заявка закреплена" : "Заявка откреплена");
    case "customerDetails":
      check(s.customers.some((x) => x.id === c.id) && !(c.id in Object.prototype), "Клиент не найден");
      check(
        !c.data.people || new Set(c.data.people.map((p) => p.id)).size === c.data.people.length,
        "Повтор контактного лица",
      );
      a.contacts[c.id] = c.data;
      return result(c.id, "Обновлены данные клиента");
    case "transferStaff": {
      const source = crm.config.people.find((p) => p.id === c.source),
        target = crm.config.people.find((p) => p.id === c.target && p.active);
      check(source && target && source !== target, "Выберите разных сотрудников, получатель должен быть активным");
      let count = 0;
      for (const o of s.orders) {
        const r = (crm.records[o.id] ??= record(o, crm.config));
        if (r.details.owner === source.id) {
          r.details.owner = target.id;
          o.manager = target.name;
          r.revision++;
          r.updated = now();
          delete r.undo;
          r.log.unshift({ at: now(), text: "Передано сотруднику " + target.name });
          count++;
        }
        for (const t of r.items)
          if (t.kind === "Задача" && !t.done && t.who === source.id) {
            t.who = target.id;
            t.stamp = uid();
            count++;
          }
      }
      for (const t of a.tasks)
        if (!t.done && t.who === source.id) {
          t.who = target.id;
          t.stamp = uid();
          count++;
        }
      return result(target.id, "Передано заявок и задач · " + count);
    }
    case "linkCustomer": {
      const source = s.customers.find((x) => x.id === c.id),
        target = s.customers.find((x) => x.id === c.target);
      check(
        source && target && source !== target && !(c.id in Object.prototype) && !(c.target in Object.prototype),
        "Выберите двух разных клиентов",
      );
      const aliases = (a.customerAliases ??= {});
      check(!aliases[c.id] && !aliases[c.target], "Выберите основные карточки клиентов");
      for (const id of Object.keys(aliases)) if (aliases[id] === c.id) aliases[id] = c.target;
      aliases[c.id] = c.target;
      return result(c.target, "Объединены связанные карточки · " + source.id + " → " + target.id);
    }
    case "saveDevice": {
      const d = c.data,
        owner = s.customers.find((x) => x.id === d.customerId);
      check(owner, "Клиент не найден");
      const old = s.devices.find((x) => x.id === c.id);
      check(!c.id || old, "Устройство не найдено");
      check(!old?.returnedAt, "Паспорт возвращённого устройства доступен только для чтения");
      check(
        !s.devices.some(
          (x) => x.id !== c.id && x.serial.trim().toLowerCase() === d.serial.toLowerCase() && (!old || !x.returnedAt),
        ),
        "Серийный номер уже зарегистрирован",
      );
      check(!old || old.serial === d.serial, "Серийный номер паспорта неизменяем");
      check(
        !old?.shipmentId || (old.customerId === d.customerId && old.model === d.model),
        "Связанные с отгрузкой клиент и модель неизменяемы",
      );
      const id = old?.id || uid(),
        history = [
          {
            at: now(),
            text: old ? "Обновлён паспорт · " + d.status + " · " + d.location : "Зарегистрировано устройство",
          },
          ...(old?.history || []),
        ].slice(0, 100);
      const next = { ...d, id, customer: owner.name, history };
      if (old?.orderId && old.warranty !== d.warranty) {
        const linked = s.orders.find((o) => o.id === old.orderId);
        if (linked?.warrantyRemindersRead)
          linked.warrantyRemindersRead = linked.warrantyRemindersRead.filter(
            (date) => date !== (d.warranty || linked.warrantyExpiresOn),
          );
      }
      if (old) Object.assign(old, next);
      else s.devices.unshift(next);
      return result(id, "Паспорт устройства · " + d.serial);
    }
    case "requestInvoice": {
      const o = order(c.id);
      check(o.stage !== "Отменён" && o.stage !== "Завершён" && o.payment === "Не оплачено", "Запрос счёта недоступен");
      check(o.paymentMethod !== "demo_online", "Для заказа уже выбрана онлайн-оплата");
      o.paymentMethod = "invoice";
      const action = "Клиент запросил счёт на оплату";
      o.history = appendHistory(o.history, action);
      automate(s, o, "Запрошен счёт", action + " · " + o.id);
      return result(o.id, action);
    }
    case "demoOnlinePayment":
    case "settleOrder": {
      const o = order(c.id);
      const demo = c.type === "demoOnlinePayment";
      const kind = demo ? "Приход" : c.kind,
        reference = demo ? "DEMO-" + o.id : c.reference;
      const value = demo ? o.amount : c.amount;
      if (demo) {
        check(
          o.stage !== "Отменён" && o.stage !== "Завершён" && o.payment === "Не оплачено",
          "Онлайн-оплата недоступна",
        );
        check(
          !a.invoices.some((i) => i.order === o.id) && paidAmount(s, o) === 0,
          "По выставленному счёту оплату подтверждает оператор",
        );
      }
      if (!demo) {
        const availability = settlementAvailability(s, o, kind);
        check(!availability.issue, availability.issue);
      }
      check(!a.payments.some((p) => p.reference === reference), "Операция с таким номером уже существует");
      const initial = Math.round(paidAmount(s, o) * 100),
        amount = Math.round(value * 100),
        total = Math.round(financeAmounts(s, o).total * 100);
      check(amount > 0 && Number.isSafeInteger(amount), "Введите сумму");
      const next = kind === "Приход" ? initial + amount : initial - amount;
      check(next >= 0 && next <= total, "Сумма превышает задолженность или остаток оплаты");
      check(kind === "Возврат" || o.stage !== "Отменён", "Заявка отменена");
      (a.settlements ??= {})[o.id] = next / 100;
      const previous = o.payment;
      if (demo) o.paymentMethod = "demo_online";
      o.payment = next === total ? "Оплачено" : next === 0 && kind === "Возврат" ? "Возврат" : "Не оплачено";
      a.payments.unshift({
        order: o.id,
        at: now(),
        status: demo ? "Тестовая онлайн-оплата" : kind === "Приход" ? "Поступление" : "Возврат",
        amount: amount / 100,
        reference,
        source: demo || o.paymentMethod === "demo_online" ? "demo" : "manual",
      });
      if (crm.records[o.id]) delete crm.records[o.id].undo;
      if (o.payment === "Оплачено" && previous !== "Оплачено") {
        automate(
          s,
          o,
          "Оплата получена",
          demo ? "Получена тестовая онлайн-оплата · " + o.id : "Получена полная оплата",
        );
        crm.records[o.id].log.unshift({ text: "Получена оплата", at: now() });
      }
      const action = (demo ? "Тестовая онлайн-оплата" : kind) + " · " + value + " ₽ · " + reference;
      o.history = appendHistory(o.history, action);
      return result(o.id, action);
    }
    case "invoice": {
      const o = order(c.id);
      const issue = invoiceIssue(s, o);
      check(!issue, issue);
      const id = "INV-" + String(a.invoices.length + 1).padStart(5, "0");
      const { customer, email, city, product, quantity, plan, services, amount } = o;
      a.invoices.unshift({
        order: o.id,
        id,
        at: now(),
        snapshot: { customer, email, city, product, quantity, plan, services, amount },
      });
      o.paymentMethod = "invoice";
      o.history = appendHistory(o.history, "Выставлен счёт " + id);
      return result(o.id, "Выставлен счёт " + id);
    }
    case "stockCount":
      return countStock(s, c);
    case "stockReturn":
      return returnStock(s, c);
    case "stockReserve":
      return reserveStock(s, c);
    case "stockMove":
      return moveStock(s, c, (o) => {
        automate(s, o, "Отгрузка", "Отгрузка · " + o.customer);
      });
    case "undoStage": {
      const o = order(c.id),
        r = crm.records[c.id],
        u = r?.undo;
      check(
        u && u.stamp === c.stamp && u.rev === r.revision && crm.version === u.version,
        "Нельзя отменить после последующих изменений",
      );
      const col = crm.config.columns.find((x) => x.id === u.column);
      check(col, "Этап больше недоступен");
      check(
        !col.limit ||
          s.orders.filter(
            (x) =>
              columnFor(x, crm.records[x.id] ?? record(x, crm.config), crm.config).id === col.id &&
              !crm.records[x.id]?.details.archived,
          ).length < col.limit,
        "Столбец заполнен",
      );
      check(!col.paidOnly || o.payment === "Оплачено", "Сначала подтвердите оплату");
      check(
        !["Комплектация", "Доставка", "Подключение", "Завершён"].includes(col.stage) || o.payment === "Оплачено",
        "Нужна оплата",
      );
      validateFields(crm.config, r, col.id);
      o.stage = col.stage;
      delete r.loss;
      r.column = col.id;
      r.entered = u.entered;
      r.revision++;
      delete r.undo;
      o.history = appendHistory(o.history, "Отменён переход · " + col.name);
      return result(o.id, "Отменён переход · " + col.name);
    }
    case "taskSave":
    case "taskState": {
      const all = tasks(s),
        prior = all.find((t) => t.id === c.id);
      check(!c.id || prior, "Задача не найдена");
      check((prior?.stamp || "") === c.stamp, "Задача изменилась. Откройте её заново");
      const link = c.type === "taskSave" ? c.data.link : prior?.link || "";
      check(!prior || link === (prior.link || ""), "Нельзя изменить привязку задачи");
      const [kind, key] = link.split("/");
      const o = kind === "deals" ? order(key) : null;
      check(
        !link ||
          o ||
          (kind === "clients" && s.customers.some((x) => x.id === key)) ||
          (kind === "devices" && s.devices.some((x) => x.id === key)) ||
          (kind === "repairs" && s.tickets.some((x) => x.id === key && x.kind === "Ремонт")),
        "Недоступная привязка",
      );
      const r = o ? (crm.records[o.id] ??= record(o, crm.config)) : null;
      const list = r?.items || a.tasks;
      const item: Item = list.find((t) => t.id === c.id) ?? {
        id: uid(),
        kind: "Задача",
        body: "",
        done: false,
        who: "me",
        created: now(),
        repeat: "Нет",
        due: "",
      };
      const reopening = c.type === "taskState" && item.done && c.state === "В работе";
      check(!item.done || reopening, "Задача уже завершена");
      if (reopening) {
        check(item.repeat === "Нет", "Для повторяющейся задачи уже создан следующий срок");
        check(
          !item.parent || all.some((t) => t.id === item.parent && !t.done),
          "Сначала верните родительскую задачу в работу",
        );
        check(c.reason?.trim(), "Укажите причину возвращения задачи");
        item.done = false;
      }
      let change = "";

      if (c.type === "taskSave") {
        const d = c.data;
        check(d.due ? Number.isFinite(Date.parse(d.due)) : d.repeat === "Нет", "Укажите срок повтора");
        check(
          [d.who, ...d.watch].every((id) => crm.config.people.some((p) => p.active && p.id === id)),
          "Сотрудник недоступен",
        );
        check(
          !d.parent ||
            (all.some((t) => t.id === d.parent && t.id !== item.id && !t.done && !t.parent && t.link === link) &&
              !all.some((t) => t.parent === item.id) &&
              d.repeat === "Нет"),
          "Проверьте родительскую задачу",
        );
        if (prior && d.due !== item.due) {
          check(c.reason?.trim(), "Укажите причину изменения срока");
          change = "Срок: " + (item.due || "не задан") + " → " + (d.due || "не задан") + " · " + c.reason;
        }
        Object.assign(item, d);
        if (!prior) {
          list.unshift(item);
          item.author = "me";
          if (o) automate(s, o, "Задача", "Задача · " + item.body);
        }
      } else if (c.state === "Выполнено") complete(s, list, item);
      else item.started = c.state === "В работе";
      if (reopening) change = "Возвращена в работу · " + c.reason;
      if (change) (item.changes ??= []).unshift({ at: now(), text: change });
      item.stamp = uid();
      const action = (c.type === "taskSave" ? "Задача" : c.state) + " · " + item.body + (change ? " · " + change : "");
      if (r) {
        r.updated = now();
        r.revision++;
        r.log.unshift({ at: now(), text: action });
      }
      return result(o?.id || item.id, action);
    }
  }
}
