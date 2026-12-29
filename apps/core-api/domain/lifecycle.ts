import type { Command, Order, Device } from "../../../packages/contracts";
import { serviceEligible, serviceDates, serviceRevision } from "../../../packages/contracts/lifecycle";
import { isPhysical } from "../../../packages/contracts/inventory";

export function configureService(o: Order, c: Extract<Command, { type: "configureService" }>) {
  if (!serviceEligible(o)) throw new Error("Обслуживание доступно для оплаченного заказа");
  if (serviceRevision(o) !== c.revision) throw new Error("Сроки изменились. Обновите данные");
  if (c.subscriptionState === "active" && !c.nextBillingOn) throw new Error("Укажите дату продления подписки");
  if (c.licenseState === "active" && !c.licenseExpiresOn) throw new Error("Укажите срок лицензии");
  if (!isPhysical(o) && (c.fiscalExpiresOn || c.ofdExpiresOn))
    throw new Error("ФН и ОФД применяются только к онлайн-кассе");
  if (o.nextBillingOn !== c.nextBillingOn)
    o.billingAnchorDay = c.nextBillingOn ? Number(c.nextBillingOn.slice(8, 10)) : undefined;
  if (o.fiscalExpiresOn !== c.fiscalExpiresOn) {
    o.reminderDismissedFor = undefined;
    if (c.fiscalExpiresOn && o.reminderDays === undefined) o.reminderDays = 30;
  }
  const read = o.serviceReminderRead ?? {};
  if (o.nextBillingOn !== c.nextBillingOn || o.subscriptionState !== c.subscriptionState) delete read.billing;
  if (o.licenseExpiresOn !== c.licenseExpiresOn || o.licenseState !== c.licenseState) delete read.license;
  if (o.ofdExpiresOn !== c.ofdExpiresOn) delete read.ofd;
  o.serviceReminderRead = read;
  o.subscriptionState = c.subscriptionState;
  o.nextBillingOn = c.nextBillingOn;
  o.licenseState = c.licenseState;
  o.licenseExpiresOn = c.licenseExpiresOn;
  if (c.licenseState === "active") o.licenseRef ??= "LIC-" + o.id;
  o.fiscalExpiresOn = c.fiscalExpiresOn;
  o.ofdExpiresOn = c.ofdExpiresOn;
  o.serviceRevision = serviceRevision(o) + 1;
}
export function setEquipmentDates(o: Order, c: Extract<Command, { type: "setEquipmentDates" }>) {
  if (!isPhysical(o) || o.stage === "Отменён") throw new Error("Сроки недоступны для этого заказа");
  if (serviceRevision(o) !== c.revision) throw new Error("Сроки изменились. Обновите данные");
  if (o.fiscalExpiresOn !== c.fiscalExpiresOn) o.reminderDismissedFor = undefined;
  if (o.warrantyExpiresOn !== c.warrantyExpiresOn && o.warrantyRemindersRead)
    o.warrantyRemindersRead = o.warrantyRemindersRead.filter((d) => d !== c.warrantyExpiresOn);
  o.fiscalExpiresOn = c.fiscalExpiresOn;
  o.warrantyExpiresOn = c.warrantyExpiresOn;
  o.serviceRevision = serviceRevision(o) + 1;
}
export function dismissServiceReminder(
  o: Order,
  c: Extract<Command, { type: "dismissServiceReminder" }>,
  devices: Device[] = [],
) {
  if (!serviceEligible(o) || !serviceDates(o, devices).some((d) => d.kind === c.kind && d.date === c.date))
    throw new Error("Срок обслуживания изменился. Обновите данные");
  if (c.kind === "fiscal") o.reminderDismissedFor = c.date;
  else if (c.kind === "warranty")
    o.warrantyRemindersRead = [...new Set([...(o.warrantyRemindersRead ?? []), c.date])].filter((date) =>
      serviceDates(o, devices).some((d) => d.kind === "warranty" && d.date === date),
    );
  else (o.serviceReminderRead ??= {})[c.kind] = c.date;
}
