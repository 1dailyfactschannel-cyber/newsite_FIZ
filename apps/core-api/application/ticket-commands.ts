import { type Command, type Snapshot } from "../../../packages/contracts";
import { appendHistory, now, ticketTransition } from "../domain/rules";
import { find, ref, uid, type CommandResult } from "./command-helpers";
type LocalCommand = Extract<
  Command,
  {
    type:
      | "readTicket"
      | "sendTicketMessage"
      | "rateTicket"
      | "createTicket"
      | "saveEngineer"
      | "updateTicket"
      | "savePartner";
  }
>;
export function applyTicketCommands(s: Snapshot, c: LocalCommand): CommandResult {
  let entity: string, action: string;
  switch (c.type) {
    case "readTicket": {
      const ticket = find(s.tickets, c.id);
      ticket.customerReadCount = (ticket.messages ?? []).filter((m) => m.author !== "Клиент").length;
      entity = ticket.id;
      action = "Прочитано обращение";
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
      if (ticket.status !== "Закрыта") throw new Error("Оценка доступна после закрытия обращения");
      ticket.rating = c.rating;
      ticket.ratingComment = c.comment;
      entity = ticket.id;
      action = "Оценено обращение";
      break;
    }
    case "createTicket": {
      if (c.orderId && find(s.orders, c.orderId).customer !== c.customer)
        throw new Error("Заказ принадлежит другому клиенту");
      if (!s.customers.some((x) => x.name === c.customer)) throw new Error("Клиент не найден");
      const requestedPartner = c.partner ? find(s.partners, c.partner) : null;
      if (requestedPartner && (c.kind !== "Ремонт" || requestedPartner.status !== "Аккредитован"))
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
          requestedPartner?.name || (c.kind === "Покупка" ? "Продажи" : c.kind === "Ремонт" ? "Сервис" : "Поддержка"),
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
      if (partner && partner.status !== "Аккредитован") throw new Error("Выберите аккредитованный центр");
      const engineer = c.engineerId ? find(s.engineers, c.engineerId) : null;
      if (engineer && (!engineer.active || engineer.partner !== partner?.id))
        throw new Error("Выберите доступного инженера этого центра");
      entity = ticket.id;
      action = "Статус обращения: " + c.status;
      if (ticket.partner !== c.partner) action += " · Исполнитель: " + (partner?.name || "Производитель");
      if (engineer && engineer.id !== ticket.engineerId) action += " · Инженер: " + engineer.name;
      if (ticket.engineerId && !engineer) action += " · Назначение инженера снято";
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
      ticket.history = appendHistory(ticket.history, action + (c.message ? " — " + c.message : ""));
      break;
    }
    case "savePartner": {
      entity = c.partner.id || uid();
      action = "Обновлён сервисный центр";
      if (c.partner.id) Object.assign(find(s.partners, entity), c.partner);
      else s.partners.push({ ...c.partner, id: entity });
      break;
    }
  }
  return { entity, action };
}
