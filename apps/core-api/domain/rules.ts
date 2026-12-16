import {
  stages,
  ticketStages,
  products,
  extras,
  type Stage,
  type TicketStage,
} from "../../../packages/contracts";
export function quote(productId: string, quantity: number, selected: string[]) {
  const product = products.find((p) => p.id === productId);
  if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 100)
    throw new Error("Проверьте комплектацию заказа");
  if (selected.some((v) => !extras.some((e) => e.id === v)))
    throw new Error("Неизвестная услуга");
  const services = extras.filter((e) => selected.includes(e.id));
  return {
    product: product.name,
    amount:
      product.price * quantity + services.reduce((a, e) => a + e.price, 0),
    services: services.map((e) => e.name).join(", "),
  };
}
export function orderTransition(from: Stage, to: Stage) {
  if (from === to) return;
  if (from === "Завершён" || from === "Отменён")
    throw new Error("Закрытый заказ нельзя переместить");
  if (to === "Отменён") return;
  if (
    !stages.includes(to) ||
    Math.abs(stages.indexOf(to) - stages.indexOf(from)) !== 1
  )
    throw new Error("Перемещайте заказ на соседний этап");
}
export function ticketTransition(from: TicketStage, to: TicketStage) {
  if (from === "Закрыта" && to !== from)
    throw new Error("Закрытое обращение нельзя изменить");
  if (!ticketStages.includes(to)) throw new Error("Некорректный статус");
}
export const now = () => new Date().toISOString();
export const appendHistory = (old: string, change: string) =>
  JSON.stringify([...JSON.parse(old || "[]"), { text: change, at: now() }]);
