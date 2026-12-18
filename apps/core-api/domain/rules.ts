import {
  ticketStages,
  type TicketStage,
} from "../../../packages/contracts";
export { quote } from "../../../packages/contracts/configuration";
export { orderTransition } from "../../../packages/contracts/crm-view";
export function ticketTransition(from: TicketStage, to: TicketStage) {
  if (from === "Закрыта" && to !== from)
    throw new Error("Закрытое обращение нельзя изменить");
  if (!ticketStages.includes(to)) throw new Error("Некорректный статус");
}
export const now = () => new Date().toISOString();
export const appendHistory = (old: string, change: string) =>
  JSON.stringify([...JSON.parse(old || "[]"), { text: change, at: now() }]);

export function nextMonth(value: string) {
  const next = new Date(value);
  const day = next.getUTCDate();
  next.setUTCMonth(next.getUTCMonth() + 1, 1);
  const end = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0));
  next.setUTCDate(Math.min(day, end.getUTCDate()));
  return next;
}
