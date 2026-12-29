import { type Command, type Snapshot } from "../../../packages/contracts";
import { isPhysical } from "../../../packages/contracts/inventory";
import { serviceRevision } from "../../../packages/contracts/lifecycle";
import { configureService, dismissServiceReminder, setEquipmentDates } from "../domain/lifecycle";
import { saveShipmentTracking } from "../domain/logistics";
import { appendHistory } from "../domain/rules";
import { find, type CommandResult } from "./command-helpers";
type LocalCommand = Extract<
  Command,
  {
    type:
      | "configureService"
      | "saveShipmentTracking"
      | "setEquipmentDates"
      | "dismissServiceReminder"
      | "setOrderDates"
      | "setFiscalReminder"
      | "dismissFiscalReminder";
  }
>;
export function applyServiceCommands(s: Snapshot, c: LocalCommand): CommandResult {
  let entity: string, action: string;
  switch (c.type) {
    case "configureService": {
      const o = find(s.orders, c.id);
      configureService(o, c);
      entity = o.id;
      action = "Обновлены лицензия, подписка и сроки обслуживания";
      o.history = appendHistory(o.history, action);
      break;
    }
    case "saveShipmentTracking": {
      entity = saveShipmentTracking(s, c);
      action = "Обновлено отслеживание отправления";
      break;
    }
    case "setEquipmentDates": {
      const o = find(s.orders, c.id);
      setEquipmentDates(o, c);
      entity = o.id;
      action = "Обновлены сроки ФН и гарантии";
      o.history = appendHistory(o.history, action);
      break;
    }
    case "dismissServiceReminder": {
      const o = find(s.orders, c.id);
      dismissServiceReminder(o, c, s.devices);
      entity = o.id;
      action = "Прочитано напоминание об обслуживании";
      break;
    }
    case "setOrderDates": {
      const o = find(s.orders, c.id);
      if (c.fiscalExpiresOn && !isPhysical(o)) throw new Error("ФН применяется только к онлайн-кассе");
      if (o.nextBillingOn !== c.nextBillingOn)
        o.billingAnchorDay = c.nextBillingOn ? Number(c.nextBillingOn.slice(8, 10)) : undefined;
      o.serviceRevision = serviceRevision(o) + 1;
      o.nextBillingOn = c.nextBillingOn;
      if (o.fiscalExpiresOn !== c.fiscalExpiresOn) o.reminderDismissedFor = undefined;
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
  }
  return { entity, action };
}
