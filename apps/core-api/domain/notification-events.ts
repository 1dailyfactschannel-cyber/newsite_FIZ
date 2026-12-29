import type { Command, Snapshot } from "../../../packages/contracts";
import type { NotificationCategory } from "../../../packages/contracts/notifications";
export function appendNotificationEvent(s: Snapshot, c: Command, entity: string, id: string, at: string) {
  let orderId = entity,
    sourceId = entity,
    category: NotificationCategory = "Заявки",
    title = "",
    description = "";
  switch (c.type) {
    case "createOrder":
    case "moveOrder":
    case "moveCRM":
    case "undoStage":
      title = s.orders.find((o) => o.id === entity)?.stage || "";
      break;
    case "invoice":
      category = "Финансы";
      title = "Выставлен счёт";
      break;
    case "assignBankTemplate":
    case "assignBankTemplates":
      orderId = c.orderId;
      category = "Документы";
      title = "Получены документы для заполнения";
      break;
    case "publishFinalDocument":
    case "submitBankForm":
    case "reviewBankForm": {
      const d = s.documents.find((d) => d.id === entity);
      if (!d) return;
      orderId = d.orderId;
      category = "Документы";
      title = d.title + " · " + d.status;
      break;
    }
    case "saveShipmentTracking":
      orderId = c.orderId;
      sourceId = c.movementId;
      category = "Доставка";
      title = c.status;
      description = [c.carrier, c.trackingNumber].filter(Boolean).join(" · ");
      break;
    case "setEquipmentDates":
    case "configureService":
    case "setOrderDates":
      category = "Сроки";
      title = "Обновлены сроки обслуживания";
      break;
    default:
      return;
  }
  if (!title || !s.orders.some((o) => o.id === orderId)) return;
  (s.notificationEvents ??= []).unshift({
    id: "event:" + id,
    category,
    title,
    description: [orderId, description].filter(Boolean).join(" · "),
    at,
    orderId,
    sourceId,
  });
  s.notificationEvents = s.notificationEvents.slice(0, 500);
}
