import { type Command, type Snapshot } from "../../../packages/contracts";
import { catalogRevision } from "../../../packages/contracts/catalog";
import { getCRM, record } from "../../../packages/contracts/crm-view";
import type { Identity } from "../../../packages/contracts/identity";
import { applyBankCommand } from "../domain/banking";
import { applyCRM, automate, move } from "../domain/crm";
import { releaseClosedReservations } from "../domain/inventory";
import { appendNotificationEvent } from "../domain/notification-events";
import { operate } from "../domain/operations";
import { activeOperator, operatorPermission } from "../domain/operator-access";
import { applyOperatorCommand, dispatchQueue } from "../domain/operator-queue";
import { now } from "../domain/rules";
import { ownsOrder } from "./customer-ownership";

import { applyCatalogCommands } from "./catalog-commands";
import { find, uid } from "./command-helpers";
import { applyContentCommands } from "./content-commands";
import { applyDocumentCommands } from "./document-commands";
import { applyOrderCommands } from "./order-commands";
import { applyServiceCommands } from "./service-commands";
import { applyTicketCommands } from "./ticket-commands";
// A fresh private snapshot is committed with its audit event in one write.
export function applyCommand(s: Snapshot, c: Command, actor?: Identity) {
  if (actor?.role === "operator" && !operatorPermission(s, actor, c)) throw new Error("Недостаточно прав");
  // Retried customer actions must not duplicate ledger entries, documents or alerts.
  if (c.type === "requestInvoice" || c.type === "demoOnlinePayment") {
    const o = s.orders.find((x) => x.id === c.id);
    if (actor?.role !== "customer" || !o || !ownsOrder(s, o, actor)) throw new Error("Недостаточно прав");
    if (c.type === "requestInvoice" && o.paymentMethod === "invoice" && o.payment === "Не оплачено")
      return { id: o.id };
    if (c.type === "demoOnlinePayment" && o.paymentMethod === "demo_online" && o.payment === "Оплачено")
      return { id: o.id };
  }
  let entity: string, action: string;
  switch (c.type) {
    case "setLineStatus":
    case "dispatchQueue": {
      ({ entity, action } = applyOperatorCommand(s, c, actor));
      if (!action) return { id: entity };
      break;
    }
    case "renew":
    case "runTimers":
    case "taskSave":
    case "taskState":
    case "customerDetails":
    case "requestInvoice":
    case "demoOnlinePayment":
    case "invoice":
    case "transferStaff":
    case "saveDevice":
    case "linkCustomer":
    case "settleOrder":
    case "stockCount":
    case "stockReturn":
    case "stockReserve":
    case "stockMove":
    case "desk":
    case "pin":
    case "undoStage":
      ({ entity, action } = operate(s, c));
      if (!action) return { id: entity };
      break;
    case "configureCRM":
    case "editCRM":
    case "setBankStatus":
    case "moveCRM":
    case "addCRM":
    case "finishCRM":
    case "readCRM":
    case "replyCRM":
      ({ entity, action } = applyCRM(s, c, actor?.role === "operator" ? activeOperator(s, actor) : undefined));
      break;
    case "readNotifications":
    case "setNotificationCategories":
      throw new Error("Настройки уведомлений сохраняются в аккаунте");
    case "saveProfile": {
      s.profile = c.profile;
      entity = "profile";
      action = "Обновлён профиль";
      break;
    }
    case "assignBankTemplates":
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
      if (c.type === "saveBank" || c.type === "saveTemplate" || c.type === "saveDocumentSet")
        s.catalogRevision = catalogRevision(s) + 1;
      break;
    case "saveCatalogModel":
    case "saveCatalogService":
    case "saveCatalogItem":
    case "savePrice":
    case "savePlan": {
      const result = applyCatalogCommands(s, c);
      if ("id" in result) return result;
      ({ entity, action } = result);
      break;
    }
    case "configureService":
    case "saveShipmentTracking":
    case "setEquipmentDates":
    case "dismissServiceReminder":
    case "setOrderDates":
    case "setFiscalReminder":
    case "dismissFiscalReminder": {
      const result = applyServiceCommands(s, c);
      if ("id" in result) return result;
      ({ entity, action } = result);
      break;
    }
    case "publishFinalDocument":
    case "createDocument":
    case "updateDocument": {
      const result = applyDocumentCommands(s, c);
      if ("id" in result) return result;
      ({ entity, action } = result);
      break;
    }
    case "readTicket":
    case "sendTicketMessage":
    case "rateTicket":
    case "createTicket":
    case "saveEngineer":
    case "updateTicket":
    case "savePartner": {
      const result = applyTicketCommands(s, c);
      if ("id" in result) return result;
      ({ entity, action } = result);
      break;
    }
    case "createOrder":
    case "moveOrder":
    case "updatePayment": {
      const result = applyOrderCommands(s, c, actor);
      if ("id" in result) return result;
      ({ entity, action } = result);
      break;
    }
    case "saveArticle":
    case "deleteArticle": {
      const result = applyContentCommands(s, c);
      if ("id" in result) return result;
      ({ entity, action } = result);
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
      if (!col || c.source !== "CRM" || !["Новая заявка", "В работе"].includes(col.stage))
        throw new Error("Создавайте заявки на начальном этапе");
      move(s, s.orders[0], col.id);
    }
    automate(s, s.orders[0], "Новая заявка", "Новая заявка · " + s.orders[0].customer);
    dispatchQueue(s);
  }
  // Refill the queue in the same server transaction when an assignment changes
  // or an active request is completed, cancelled, archived or transferred.
  if (
    c.type === "configureCRM" ||
    c.type === "moveCRM" ||
    c.type === "moveOrder" ||
    c.type === "editCRM" ||
    c.type === "setBankStatus" ||
    c.type === "transferStaff" ||
    c.type === "undoStage"
  )
    dispatchQueue(s);
  if (
    c.type === "updatePayment" &&
    c.payment === "Оплачено" &&
    !s.crm?.records[entity]?.log.some((x) => x.text === "Получена оплата")
  ) {
    automate(s, find(s.orders, entity), "Оплата получена", "Подтверждена оплата");
    s.crm!.records[entity].log.unshift({ text: "Получена оплата", at: now() });
  }
  if (c.type === "submitBankForm")
    automate(s, find(s.orders, find(s.documents, c.id).orderId), "Документ на проверке", "Клиент отправил документ");
  if (c.type === "sendTicketMessage") {
    const related = s.orders.find((o) => o.id === find(s.tickets, c.id).orderId);
    if (related) automate(s, related, "Сообщение клиента", "Новое сообщение клиента");
  }
  releaseClosedReservations(s);
  const eventId = uid(),
    at = now();
  appendNotificationEvent(s, c, entity, eventId, at);
  s.audit.unshift({
    id: eventId,
    entity,
    action,
    created: at,
    ...(actor ? { actorId: actor.id, actorRole: actor.role } : {}),
  });
  return { id: entity };
}
