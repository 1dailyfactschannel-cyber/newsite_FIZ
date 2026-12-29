import { operate } from "../domain/operations";
import { ops } from "../../../packages/contracts/operations";
import { applyCRM, move, automate } from "../domain/crm";
import { getCRM, record } from "../../../packages/contracts/crm-view";
import { eligibleTemplates } from "../domain/document-sets";
import { applyBankCommand, selectedBank, issueForms } from "../domain/banking";
import { quote, ticketTransition, now, appendHistory } from "../domain/rules";
import { sanitizeHtml } from "../domain/content";
import { products, extras, type Command, type Snapshot } from "../../../packages/contracts";

const uid = () => crypto.randomUUID();
const ref = (prefix: string) => prefix + "-" + uid().slice(0, 8).toUpperCase();

function find<T extends { id: string }>(items: T[], id: string): T {
  const item = items.find((x) => x.id === id);
  if (!item) throw new Error("Запись не найдена. Обновите данные.");
  return item;
}

// A fresh private snapshot is committed with its audit event in one write.
export function applyCommand(s: Snapshot, c: Command) {
  let entity: string, action: string;
  switch (c.type) {
    case "renew":
    case "runTimers":
    case "taskSave":
    case "taskState":
    case "customerDetails":
    case "invoice":
    case "transferStaff":
    case "saveDevice":
    case "linkCustomer":
    case "settleOrder":
    case "stockMove":
    case "desk":
    case "pin":
    case "undoStage":
      ({ entity, action } = operate(s, c));
      break;
    case "configureCRM":
    case "editCRM":
    case "moveCRM":
    case "addCRM":
    case "finishCRM":
    case "readCRM":
    case "replyCRM":
      ({ entity, action } = applyCRM(s, c));
      break;
    case "savePrice": {
      if (![...products, ...extras].some(x => x.id === c.id)) throw new Error("Позиция не найдена");
      (s.pricing ??= {})[c.id] = c.price; entity = c.id; action = "Обновлена цена"; break;
    }
    case "setOrderDates": {
      const o = find(s.orders, c.id);
      o.nextBillingOn = c.nextBillingOn;
      if (o.fiscalExpiresOn !== c.fiscalExpiresOn)
        o.reminderDismissedFor = undefined;
      o.fiscalExpiresOn = c.fiscalExpiresOn;
      entity = o.id;
      action = "Обновлены сроки обслуживания";
      break;
    }
    case "setFiscalReminder": {
      const o = find(s.orders, c.id);
      o.reminderDays = c.days;
      o.reminderDismissedFor = undefined;
      entity = o.id;
      action = "Настроено напоминание ФН";
      break;
    }
    case "dismissFiscalReminder": {
      const o = find(s.orders, c.id);
      o.reminderDismissedFor = o.fiscalExpiresOn;
      entity = o.id;
      action = "Прочитано напоминание ФН";
      break;
    }
    case "publishFinalDocument": {
      const o = find(s.orders, c.orderId);
      if (o.requiresInvoice && o.payment !== "Оплачено") throw new Error("Итоговые документы выдаются после оплаты");
      entity = ref("DOC");
      s.documents.unshift({
        id: entity,
        orderId: o.id,
        customer: o.customer,
        title: c.title,
        status: "Принят",
        notes: "",
        fileName: c.file.name,
        finalFile: c.file,
        updated: now(),
      });
      action = "Выдан итоговый документ";
      break;
    }
    case "readTicket": {
      const ticket = find(s.tickets, c.id);
      ticket.customerReadCount = (ticket.messages ?? []).filter(
        (m) => m.author !== "Клиент",
      ).length;
      entity = ticket.id;
      action = "Прочитано обращение";
      break;
    }
    case "saveProfile": {
      s.profile = c.profile;
      entity = "profile";
      action = "Обновлён профиль";
      break;
    }
    case "sendTicketMessage": {
      const ticket = find(s.tickets, c.id);
      if (ticket.status === "Закрыта") throw new Error("Обращение закрыто");
      (ticket.messages ??= []).push({
        id: uid(),
        text: c.text,
        created: now(),
        author: "Клиент",
        attachment: c.attachment || undefined,
      });
      entity = ticket.id;
      action = "Новое сообщение";
      break;
    }
    case "rateTicket": {
      const ticket = find(s.tickets, c.id);
      if (ticket.status !== "Закрыта")
        throw new Error("Оценка доступна после закрытия обращения");
      ticket.rating = c.rating;
      ticket.ratingComment = c.comment;
      entity = ticket.id;
      action = "Оценено обращение";
      break;
    }
    case "assignBankTemplate":
    case "openBankForm":
    case "saveBankField":
    case "setBankFormStep":
    case "saveDocumentSet":
    case "saveBank":
    case "saveTemplate":
    case "fillBankForm":
    case "signBankForm":
    case "submitBankForm":
    case "reviewBankForm":
      ({ entity, action } = applyBankCommand(s, c));
      break;

    case "createOrder": {
      const existing = c.requestId && s.orders.find(o => o.applicationRequestId === c.requestId && o.email === c.email.trim().toLowerCase());
      if (existing) return { id: existing.id };
      const bank = selectedBank(s, c.bankId, c.bankVersion);
      const plan = find(s.plans, c.planId);
      const q = quote(c.productId, c.quantity, c.extras, s.pricing);
      const email = c.email.trim().toLowerCase();
      const found = s.customers.find((x) => x.email === email);
      const customerId = found?.id || uid();
      if (!found) s.customers.push({ id: customerId, name: c.customer, email, city: c.city || "" });
      entity = ref("POS");
      action = "Создан заказ";
      s.orders.unshift({
        bank,
        requiresInvoice: true,
        applicationRequestId: c.requestId,
        bankTemplates: structuredClone(eligibleTemplates(s, bank.id)),
        id: entity,
        customer: found?.name || c.customer,
        customerId,
        email,
        city: c.city || "",
        ...(c.phone ? { contactName: c.customer } : {}),
        ...q,
        quantity: c.quantity,
        monthlyPrice: plan.price,
        plan: plan.name + " · v" + plan.version,
        stage: "Новая заявка",
        payment: "Не оплачено",
        delivery: c.extras.includes("delivery")
          ? "Не отправлено"
          : "Не требуется",
        manager: "Не назначен",
        created: now(),
        history: appendHistory("[]", "Заявка оформлена"),
      });
      break;
    }
    case "moveOrder": {
      const order = find(s.orders, c.id);
      move(
        s,
        order,
        getCRM(s).config.columns.find((x) => x.stage === c.stage)!.id,
      );
      entity = order.id;
      action = "Этап: " + c.stage;
      break;
    }
    case "updatePayment": {
      const order = find(s.orders, c.id);
      entity = order.id;
      if (c.payment === "Оплачено" && order.payment !== "Оплачено" && order.requiresInvoice && !s.ops?.invoices.some(i => i.order === order.id)) throw new Error("Сначала выставьте счёт");
      if (c.payment === "Оплачено" && order.stage === "Отменён") throw new Error("Заявка отменена");
      if (s.ops?.settlements?.[order.id] !== undefined && order.payment !== c.payment) throw new Error("Используйте операции оплаты в разделе Финансы");
      action = "Оплата: " + c.payment;
      if (order.payment !== c.payment) {
        const ledger = (s.ops ??= ops(s));
        ledger.payments.unshift({
          order: order.id,
          at: now(),
          status: c.payment,
          amount: order.amount,
        });
        if (s.crm?.records[order.id]) delete s.crm.records[order.id].undo;
      }
      order.payment = c.payment;
      if (
        c.payment === "Оплачено" &&
        order.bank &&
        !order.bankDocumentsIssued
      ) {
        s.documents.unshift(...issueForms(s, order));
        order.bankDocumentsIssued = true;
        action += " · Выдан банковский комплект";
      }
      order.history = appendHistory(order.history, action);
      break;
    }
    case "createTicket": {
      if (c.orderId && find(s.orders, c.orderId).customer !== c.customer)
        throw new Error("Заказ принадлежит другому клиенту");
      if (!s.customers.some((x) => x.name === c.customer))
        throw new Error("Клиент не найден");
      const requestedPartner = c.partner ? find(s.partners, c.partner) : null;
      if (
        requestedPartner &&
        (c.kind !== "Ремонт" || requestedPartner.status !== "Аккредитован")
      )
        throw new Error("Выберите аккредитованный сервисный центр");
      entity = ref(c.kind === "Ремонт" ? "RMA" : "SUP");
      action = "Создано обращение";
      s.tickets.unshift({
        id: entity,
        customer: c.customer,
        orderId: c.orderId,
        subject: c.subject,
        kind: c.kind,
        status: "Новая",
        priority: "Обычный",
        partner: requestedPartner?.id || "",
        owner:
          requestedPartner?.name ||
          (c.kind === "Покупка"
            ? "Продажи"
            : c.kind === "Ремонт"
              ? "Сервис"
              : "Поддержка"),
        message: c.message,
        created: now(),
        history: appendHistory("[]", action),
      });
      break;
    }
    case "saveEngineer": {
      const engineer = c.engineer;
      find(s.partners, engineer.partner);
      entity = engineer.id || uid();
      if (engineer.id) {
        const previous = find(s.engineers, entity);
        if (previous.partner !== engineer.partner)
          throw new Error("Сотрудник другого центра");
        if (
          !engineer.active &&
          s.tickets.some(
            (t) => t.engineerId === entity && t.status !== "Закрыта",
          )
        )
          throw new Error("Сначала переназначьте открытые заявки инженера");
        Object.assign(previous, engineer);
      } else {
        s.engineers.push({ ...engineer, id: entity });
      }
      action = "Обновлён состав инженеров";
      break;
    }
    case "updateTicket": {
      const ticket = find(s.tickets, c.id);
      ticketTransition(ticket.status, c.status);
      const partner = c.partner ? find(s.partners, c.partner) : null;
      if (partner && partner.status !== "Аккредитован")
        throw new Error("Выберите аккредитованный центр");
      const engineer = c.engineerId ? find(s.engineers, c.engineerId) : null;
      if (engineer && (!engineer.active || engineer.partner !== partner?.id))
        throw new Error("Выберите доступного инженера этого центра");
      entity = ticket.id;
      action = "Статус обращения: " + c.status;
      if (ticket.partner !== c.partner)
        action += " · Исполнитель: " + (partner?.name || "Производитель");
      if (engineer && engineer.id !== ticket.engineerId)
        action += " · Инженер: " + engineer.name;
      if (ticket.engineerId && !engineer)
        action += " · Назначение инженера снято";
      ticket.engineerId = engineer?.id;
      ticket.status = c.status;
      ticket.partner = c.partner;
      ticket.owner = partner?.name || "Производитель";
      if (c.message)
        (ticket.messages ??= []).push({
          id: uid(),
          text: c.message,
          created: now(),
          author: partner?.name || "Поддержка",
        });
      ticket.history = appendHistory(
        ticket.history,
        action + (c.message ? " — " + c.message : ""),
      );
      break;
    }
    case "saveArticle": {
      const a = {
        ...c.article,
        id: c.article.id || uid(),
        body: sanitizeHtml(c.article.body),
        updated: now(),
        cover: /^\/api\/media\/[a-f0-9-]+$/.test(c.article.cover)
          ? c.article.cover
          : "",
      };
      entity = a.id;
      action =
        a.status === "published" ? "Опубликован материал" : "Сохранён черновик";
      if (c.article.id) Object.assign(find(s.articles, a.id), a);
      else s.articles.unshift(a);
      break;
    }
    case "deleteArticle":
      entity = find(s.articles, c.id).id;
      action = "Материал удалён";
      s.articles = s.articles.filter((a) => a.id !== entity);
      break;
    case "savePlan": {
      const p = c.id ? find(s.plans, c.id) : {id:uid(), name:c.name, price:c.price, description:c.description, features:c.features, version:0};
      if (!c.id) s.plans.push(p);
      entity = p.id;
      action = "Новая версия тарифа";
      Object.assign(p, {
        name: c.name,
        price: c.price,
        description: c.description,
        features: c.features,
        version: p.version + 1,
      });
      break;
    }
    case "savePartner": {
      entity = c.partner.id || uid();
      action = "Обновлён сервисный центр";
      if (c.partner.id) Object.assign(find(s.partners, entity), c.partner);
      else s.partners.push({ ...c.partner, id: entity });
      break;
    }
    case "createDocument": {
      const order = find(s.orders, c.orderId);
      if (order.requiresInvoice && order.payment !== "Оплачено") throw new Error("Документы доступны после оплаты");
      entity = ref("DOC");
      action = "Документ направлен клиенту";
      s.documents.unshift({
        id: entity,
        orderId: order.id,
        customer: order.customer,
        title: c.title,
        notes: c.notes,
        status: "Ожидает заполнения",
        fileName: "",
        updated: now(),
      });
      break;
    }
    case "updateDocument": {
      const doc = find(s.documents, c.id);
      if (doc.form)
        throw new Error(
          "Для банковских документов используйте заполнение, подписание и проверку",
        );
      entity = doc.id;
      action = "Документ: " + c.status;
      Object.assign(doc, {
        status: c.status,
        notes: c.notes,
        fileName: c.fileName,
        updated: now(),
      });
      break;
    }
  }
  if (c.type === "createOrder") {
    const crm = (s.crm ??= getCRM(s));
    crm.records[entity] = {
      ...record(s.orders[0], crm.config),
      source: c.source || "Сайт",
    };
    if (c.phone) crm.records[entity].details.phone = c.phone;
    if (c.initialColumn) {
      const col = crm.config.columns.find((x) => x.id === c.initialColumn);
      if (
        !col ||
        c.source !== "CRM" ||
        !["Новая заявка", "В работе"].includes(col.stage)
      )
        throw new Error("Создавайте заявки на начальном этапе");
      move(s, s.orders[0], col.id);
    }
    automate(
      s,
      s.orders[0],
      "Новая заявка",
      "Новая заявка · " + s.orders[0].customer,
    );
  }
  if (
    c.type === "updatePayment" &&
    c.payment === "Оплачено" &&
    !s.crm?.records[entity]?.log.some((x) => x.text === "Получена оплата")
  ) {
    automate(
      s,
      find(s.orders, entity),
      "Оплата получена",
      "Подтверждена оплата",
    );
    s.crm!.records[entity].log.unshift({ text: "Получена оплата", at: now() });
  }
  if (c.type === "submitBankForm")
    automate(
      s,
      find(s.orders, find(s.documents, c.id).orderId),
      "Документ на проверке",
      "Клиент отправил документ",
    );
  if (c.type === "sendTicketMessage") {
    const related = s.orders.find(
      (o) => o.id === find(s.tickets, c.id).orderId,
    );
    if (related)
      automate(s, related, "Сообщение клиента", "Новое сообщение клиента");
  }
  s.audit.unshift({ id: uid(), entity, action, created: now() });
  return { id: entity };
}
