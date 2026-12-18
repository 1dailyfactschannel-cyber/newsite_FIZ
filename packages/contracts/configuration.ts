import { products, extras } from "./index";

export const isDrive = (id: string) => id === "fn" || id === "fn36";
export const available = (product: string, id: string) =>
  product === "pos3" || ["setup", "training"].includes(id);
export const linePrice = (item: typeof extras[number], count: number) =>
  item.price * (isDrive(item.id) ? count : 1);
export function configure(product: string, ids?: string[]) {
  const selected = (ids ?? ["fn", "ofd"]).filter(id =>
    extras.some(e => e.id === id) && available(product, id));
  return selected.filter(id => !isDrive(id) || id === selected.find(isDrive));
}
export function quote(productId: string, quantity: number, selected: string[]) {
  const product = products.find((p) => p.id === productId);
  if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 100)
    throw new Error("Проверьте комплектацию заказа");
  if (selected.some((v) => !extras.some((e) => e.id === v)))
    throw new Error("Неизвестная услуга");
  const services = extras.filter((e) => selected.includes(e.id));
  if (services.some(e => !available(productId, e.id)) ||
      services.filter(e => isDrive(e.id)).length > 1)
    throw new Error("Проверьте совместимость услуг и кассы");
  return {
    product: product.name,
    amount:
      product.price * quantity + services.reduce((a, e) => a + linePrice(e, quantity), 0),
    services: services.map((e) => e.name).join(", "),
  };
}
