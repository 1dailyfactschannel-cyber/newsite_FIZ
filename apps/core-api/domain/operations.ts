import type { Snapshot } from "../../../packages/contracts";
import type { Item } from "../../../packages/contracts/crm";
import {
  tasks,
  ops,
  balances,
  monthlyPrice, paidAmount,
  type Operation,
} from "../../../packages/contracts/operations";
import {
  record,
  getCRM,
  timedEvents, columnFor, validateFields,
} from "../../../packages/contracts/crm-view";
import { automate } from "./crm";
import { issueForms } from "./banking";
import { complete } from "./tasks";
import { now, appendHistory, nextMonth } from "./rules";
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
      check(amount !== undefined && amount > 0, "Стоимость тарифа не определена");
      check(o.nextBillingOn === c.date, "Дата продления изменилась");
      check(!a.payments.some(p => p.order === o.id && p.period === c.date), "Период уже оплачен");
      const next = nextMonth(c.date);
      o.nextBillingOn = next.toISOString().slice(0, 10);
      a.payments.unshift({ order: o.id, period: c.date, status: "Подписка", at: now(), amount });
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
      check(
        new Set(c.data.layout).size === c.data.layout.length,
        "Повтор виджета",
      );
      a.desk = c.data;
      return result("desk", "Настроено рабочее место");
    case "pin":
      order(c.id);
      a.pinned = a.pinned.filter((x) => x !== c.id);
      if (c.pinned) a.pinned.unshift(c.id);
      return result(c.id, c.pinned ? "Заявка закреплена" : "Заявка откреплена");
    case "customerDetails":
      check(
        s.customers.some((x) => x.id === c.id) && !(c.id in Object.prototype),
        "Клиент не найден",
      );
      check(!c.data.people || new Set(c.data.people.map(p=>p.id)).size===c.data.people.length,"Повтор контактного лица");
      a.contacts[c.id] = c.data;
      return result(c.id, "Обновлены данные клиента");
    case "transferStaff": {
      const source=crm.config.people.find(p=>p.id===c.source),target=crm.config.people.find(p=>p.id===c.target&&p.active);
      check(source&&target&&source!==target,"Выберите разных сотрудников, получатель должен быть активным");
      let count=0;
      for(const o of s.orders){
        const r=(crm.records[o.id]??=record(o,crm.config));
        if(r.details.owner===source.id){
          r.details.owner=target.id;o.manager=target.name;r.revision++;r.updated=now();delete r.undo;
          r.log.unshift({at:now(),text:"Передано сотруднику "+target.name});count++;
        }
        for(const t of r.items)if(t.kind==="Задача"&&!t.done&&t.who===source.id){t.who=target.id;t.stamp=uid();count++;}
      }
      for(const t of a.tasks)if(!t.done&&t.who===source.id){t.who=target.id;t.stamp=uid();count++;}
      return result(target.id,"Передано заявок и задач · "+count);
    }
    case "linkCustomer": {
      const source = s.customers.find(x=>x.id===c.id), target=s.customers.find(x=>x.id===c.target);
      check(source && target && source!==target && !(c.id in Object.prototype) && !(c.target in Object.prototype), "Выберите двух разных клиентов");
      const aliases=(a.customerAliases??={});
      check(!aliases[c.id]&&!aliases[c.target], "Выберите основные карточки клиентов");
      for(const id of Object.keys(aliases)) if(aliases[id]===c.id) aliases[id]=c.target;
      aliases[c.id]=c.target;
      return result(c.target, "Объединены связанные карточки · "+source.id+" → "+target.id);
    }
    case "saveDevice": {
      const d=c.data, owner=s.customers.find(x=>x.id===d.customerId);
      check(owner,"Клиент не найден");
      const old=s.devices.find(x=>x.id===c.id);
      check(!c.id||old,"Устройство не найдено");
      check(!s.devices.some(x=>x.id!==c.id&&x.serial.trim().toLowerCase()===d.serial.toLowerCase()),"Серийный номер уже зарегистрирован");
      check(!old||old.serial===d.serial,"Серийный номер паспорта неизменяем");
      const id=old?.id||uid(), history=[{at:now(),text:old?"Обновлён паспорт · "+d.status+" · "+d.location:"Зарегистрировано устройство"},...(old?.history||[])].slice(0,100);
      const next={...d,id,customer:owner.name,history};
      if(old)Object.assign(old,next);else s.devices.unshift(next);
      return result(id,"Паспорт устройства · "+d.serial);
    }
    case "settleOrder": {
      const o=order(c.id);
      check(c.kind === "Возврат" || !o.requiresInvoice || a.invoices.some(i => i.order === o.id), "Сначала выставьте счёт");
      check(!a.payments.some(p=>p.reference===c.reference),"Операция с таким номером уже существует");
      const initial=Math.round(paidAmount(s,o)*100), amount=Math.round(c.amount*100), total=Math.round(o.amount*100);
      check(amount>0&&Number.isSafeInteger(amount),"Введите сумму");
      const next=c.kind==="Приход"?initial+amount:initial-amount;
      check(next>=0&&next<=total,"Сумма превышает задолженность или остаток оплаты");
      check(c.kind==="Возврат"||o.stage!=="Отменён","Заявка отменена");
      (a.settlements??={})[o.id]=next/100;
      const previous=o.payment;
      o.payment=next===total?"Оплачено":next===0&&c.kind==="Возврат"?"Возврат":"Не оплачено";
      a.payments.unshift({order:o.id,at:now(),status:c.kind==="Приход"?"Поступление":"Возврат",amount:amount/100,reference:c.reference});
      if(crm.records[o.id])delete crm.records[o.id].undo;
      if(o.payment==="Оплачено"&&o.bank&&!o.bankDocumentsIssued){
        s.documents.unshift(...issueForms(s,o)); o.bankDocumentsIssued=true;
      }
      if(o.payment==="Оплачено"&&previous!=="Оплачено")automate(s,o,"Оплата получена","Получена полная оплата");
      const action=c.kind+" · "+c.amount+" ₽ · "+c.reference;
      o.history=appendHistory(o.history,action);
      return result(o.id,action);
    }
    case "invoice": {
      const o = order(c.id);
      check(
        o.stage !== "Отменён" && !a.invoices.some((x) => x.order === o.id),
        "Счёт уже создан или заявка отменена",
      );
      const id = "INV-" + String(a.invoices.length + 1).padStart(5, "0");
      const {customer,email,city,product,quantity,plan,services,amount}=o;
      a.invoices.unshift({ order:o.id,id,at:now(),snapshot:{customer,email,city,product,quantity,plan,services,amount} });
      return result(o.id, "Выставлен счёт " + id);
    }
    case "stockMove": {
      const m = c.data,
        b = balances(a.movements).find(
          (x) => x.sku === m.sku && x.warehouse === m.warehouse,
        );
      if (m.kind !== "Приход")
        check(b && b.qty >= m.qty, "Недостаточно товара на складе");
      if (m.kind === "Перемещение")
        check(m.to && m.to !== m.warehouse, "Выберите другой склад");
      if (m.kind === "Отгрузка") {
        const o = order(m.order);
        check(
          o.payment === "Оплачено" && o.stage !== "Отменён",
          "Для отгрузки нужна оплаченная заявка",
        );
        check(
          m.sku === o.product &&
            a.movements
              .filter((x) => x.kind === "Отгрузка" && x.order === o.id)
              .reduce((n, x) => n + x.qty, 0) +
              m.qty <=
              o.quantity,
          "Проверьте товар и количество по заказу",
        );
        automate(s, o, "Отгрузка", "Отгрузка · " + o.customer);
        o.history = appendHistory(o.history, "Отгружено · " + m.qty + " шт.");
      }
      const value =
        m.kind === "Приход"
          ? m.cost * m.qty
          : Math.round(((b!.value * m.qty) / b!.qty) * 100) / 100;
      const id = uid();
      a.movements.unshift({ ...m, id, at: now(), value });
      return result(
        m.kind === "Отгрузка" ? m.order : id,
        m.kind + " · " + m.sku + " × " + m.qty,
      );
    }
    case "undoStage": {
      const o = order(c.id),
        r = crm.records[c.id],
        u = r?.undo;
      check(
        u &&
          u.stamp === c.stamp &&
          u.rev === r.revision &&
          crm.version === u.version,
        "Нельзя отменить после последующих изменений",
      );
      const col = crm.config.columns.find((x) => x.id === u.column);
      check(col, "Этап больше недоступен");
      check(
        !col.limit ||
          s.orders.filter((x) => columnFor(x,crm.records[x.id]??record(x,crm.config),crm.config).id===col.id&&!crm.records[x.id]?.details.archived).length <
            col.limit,
        "Столбец заполнен",
      );
      check(
        !col.paidOnly || o.payment === "Оплачено",
        "Сначала подтвердите оплату",
      );
      check(!["Комплектация","Доставка","Подключение","Завершён"].includes(col.stage) || o.payment === "Оплачено", "Нужна оплата");
      validateFields(crm.config,r,col.id);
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
      check(
        (prior?.stamp || "") === c.stamp,
        "Задача изменилась. Откройте её заново",
      );
      const link = c.type === "taskSave" ? c.data.link : prior?.link || "";
      check(
        !prior || link === (prior.link || ""),
        "Нельзя изменить привязку задачи",
      );
      const [kind, key] = link.split("/");
      const o = kind === "deals" ? order(key) : null;
      check(
        !link ||
          o ||
          (kind === "clients" && s.customers.some((x) => x.id === key)) ||
          (kind === "devices" && s.devices.some((x) => x.id === key)) ||
          (kind === "repairs" &&
            s.tickets.some((x) => x.id === key && x.kind === "Ремонт")),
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
      const reopening=c.type==="taskState"&&item.done&&c.state==="В работе";
      check(!item.done||reopening,"Задача уже завершена");
      if(reopening){
        check(item.repeat==="Нет","Для повторяющейся задачи уже создан следующий срок");
        check(!item.parent||all.some(t=>t.id===item.parent&&!t.done),"Сначала верните родительскую задачу в работу");
        check(c.reason?.trim(),"Укажите причину возвращения задачи");
        item.done=false;
      }
      let change="";

      if (c.type === "taskSave") {
        const d = c.data;
        check(
          d.due ? Number.isFinite(Date.parse(d.due)) : d.repeat === "Нет",
          "Укажите срок повтора",
        );
        check(
          [d.who, ...d.watch].every((id) =>
            crm.config.people.some((p) => p.active && p.id === id),
          ),
          "Сотрудник недоступен",
        );
        check(
          !d.parent ||
            (all.some(
              (t) =>
                t.id === d.parent &&
                t.id !== item.id &&
                !t.done &&
                !t.parent &&
                t.link === link,
            ) &&
              !all.some((t) => t.parent === item.id) &&
              d.repeat === "Нет"),
          "Проверьте родительскую задачу",
        );
        if(prior&&d.due!==item.due){
          check(c.reason?.trim(),"Укажите причину изменения срока");
          change="Срок: "+(item.due||"не задан")+" → "+(d.due||"не задан")+" · "+c.reason;
        }
        Object.assign(item, d);
        if (!prior) {
          list.unshift(item);
          item.author = "me";
          if (o) automate(s, o, "Задача", "Задача · " + item.body);
        }
      } else if (c.state === "Выполнено") complete(s, list, item);
      else item.started = c.state === "В работе";
      if(reopening)change="Возвращена в работу · "+c.reason;
      if(change)(item.changes??=[]).unshift({at:now(),text:change});
      item.stamp = uid();
      const action = ((c.type === "taskSave" ? "Задача" : c.state) + " · " + item.body)+(change?" · "+change:"");
      if (r) {
        r.updated = now();
        r.revision++;
        r.log.unshift({ at: now(), text: action });
      }
      return result(o?.id || item.id, action);
    }
  }
}
