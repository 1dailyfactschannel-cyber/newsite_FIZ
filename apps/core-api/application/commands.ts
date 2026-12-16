import { eligibleTemplates } from "../domain/document-sets";
import { applyBankCommand, selectedBank, issueForms } from "../domain/banking";
import { quote, orderTransition, ticketTransition, now, appendHistory } from "../domain/rules";
import { sanitizeHtml } from "../domain/content";
import type { Command, Snapshot } from "../../../packages/contracts";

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
    case "openBankForm": case "saveBankField": case "setBankFormStep": case "saveDocumentSet": case "saveBank": case "saveTemplate": case "fillBankForm": case "signBankForm": case "submitBankForm": case "reviewBankForm":
      ({ entity, action } = applyBankCommand(s, c)); break;

    case "createOrder": {
      const bank = selectedBank(s, c.bankId, c.bankVersion);
      const plan = find(s.plans, c.planId);
      const q = quote(c.productId, c.quantity, c.extras);
      const email = c.email.trim().toLowerCase();
      const found = s.customers.find((x) => x.email === email);
      if (!found)
        s.customers.push({ id: uid(), name: c.customer, email, city: c.city });
      entity = ref("POS");
      action = "Создан заказ";
      s.orders.unshift({
        bank, bankTemplates: structuredClone(eligibleTemplates(s, bank.id)), id: entity, customer: found?.name || c.customer, email, city: c.city,
        ...q, quantity: c.quantity, plan: plan.name + " · v" + plan.version,
        stage: "Новая заявка", payment: "Не оплачено",
        delivery: c.extras.includes("delivery") ? "Не отправлено" : "Не требуется",
        manager: "Не назначен", created: now(), history: appendHistory("[]", "Заявка оформлена"),
      });
      break;
    }
    case "moveOrder": {
      const order = find(s.orders, c.id);
      orderTransition(order.stage, c.stage);
      if (c.stage === "Комплектация" && order.payment !== "Оплачено")
        throw new Error("Сначала подтвердите оплату");
      entity = order.id;
      action = "Этап: " + c.stage;
      order.stage = c.stage;
      order.history = appendHistory(order.history, action);
      break;
    }
    case "updatePayment": {
      const order = find(s.orders, c.id);
      entity = order.id;
      action = "Оплата: " + c.payment;
      order.payment = c.payment;
      if (c.payment === "Оплачено" && order.bank && !order.bankDocumentsIssued) {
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
      entity = ref(c.kind === "Ремонт" ? "RMA" : "SUP");
      action = "Создано обращение";
      s.tickets.unshift({
        id: entity, customer: c.customer, orderId: c.orderId,
        subject: c.subject, kind: c.kind, status: "Новая", priority: "Обычный",
        partner: "", owner: c.kind === "Покупка" ? "Продажи" : c.kind === "Ремонт" ? "Сервис" : "Поддержка",
        message: c.message, created: now(), history: appendHistory("[]", action),
      });
      break;
    }
    case "saveEngineer": {
      const engineer = c.engineer;
      find(s.partners, engineer.partner);
      entity = engineer.id || uid();
      if (engineer.id) {
        const previous = find(s.engineers, entity);
        if (previous.partner !== engineer.partner) throw new Error("Сотрудник другого центра");
        if (!engineer.active && s.tickets.some((t) => t.engineerId === entity && t.status !== "Закрыта"))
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
      if (ticket.engineerId && !engineer) action += " · Назначение инженера снято";
      ticket.engineerId = engineer?.id;
      ticket.status = c.status;
      ticket.partner = c.partner;
      ticket.owner = partner?.name || "Производитель";
      ticket.history = appendHistory(ticket.history, action + (c.message ? " — " + c.message : ""));
      break;
    }
    case "saveArticle": {
      const a = {
        ...c.article, id: c.article.id || uid(),
        body: sanitizeHtml(c.article.body), updated: now(),
        cover: /^\/api\/media\/[a-f0-9-]+$/.test(c.article.cover) ? c.article.cover : "",
      };
      entity = a.id;
      action = a.status === "published" ? "Опубликован материал" : "Сохранён черновик";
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
      const p = find(s.plans, c.id);
      entity = p.id;
      action = "Новая версия тарифа";
      Object.assign(p, {
        name: c.name, price: c.price, description: c.description,
        features: c.features, version: p.version + 1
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
      entity = ref("DOC");
      action = "Документ направлен клиенту";
      s.documents.unshift({
        id: entity, orderId: order.id, customer: order.customer,
        title: c.title, notes: c.notes, status: "Ожидает заполнения",
        fileName: "", updated: now(),
      });
      break;
    }
    case "updateDocument": {
      const doc = find(s.documents, c.id);
      if (doc.form) throw new Error("Для банковских документов используйте заполнение, подписание и проверку");
      entity = doc.id;
      action = "Документ: " + c.status;
      Object.assign(doc, { status: c.status, notes: c.notes, fileName: c.fileName, updated: now() });
      break;
    }
  }
  s.audit.unshift({ id: uid(), entity, action, created: now() });
  return { id: entity };
}
