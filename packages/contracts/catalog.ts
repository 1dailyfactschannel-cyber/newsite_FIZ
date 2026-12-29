import { type Plan, type Snapshot } from "./index";
import { allProducts, allExtras } from "./catalog-items";
import { quote } from "./configuration";
import { activeBankTemplates } from "./banking";

export const catalogRevision = (s: Snapshot) => s.catalogRevision ?? 0;
export const catalogItemActive = (s: Snapshot, id: string) => s.catalogAvailability?.[id] !== false;
export const isPriced = (s: Snapshot, id: string) =>
  Number.isSafeInteger(s.pricing?.[id]) && (s.pricing?.[id] ?? -1) >= 0;
export const publicProducts = (s: Snapshot) => allProducts(s).filter((p) => catalogItemActive(s, p.id));
export const publicExtras = (s: Snapshot) => allExtras(s).filter((e) => catalogItemActive(s, e.id));
export const publicBanks = (s: Snapshot) => s.banks.filter((b) => b.active && activeBankTemplates(s, b.id).length > 0);
export const planAvailable = (plan: Plan, productId: string) =>
  plan.active !== false && (!plan.products || plan.products.includes(productId));
export const productPlans = (s: Snapshot, productId: string) => s.plans.filter((p) => planAvailable(p, productId));
export function assertCatalogRevision(s: Snapshot, expected: number) {
  if (catalogRevision(s) !== expected)
    throw new Error("Условия каталога изменились. Проверьте обновлённую комплектацию и цены.");
}
export function catalogQuote(s: Snapshot, productId: string, quantity: number, selected: string[]) {
  if (!catalogItemActive(s, productId)) throw new Error("Продукт больше недоступен для заказа");
  if (selected.some((id) => !catalogItemActive(s, id)))
    throw new Error("Выбранная услуга больше недоступна. Уберите её из комплекта.");
  return quote(productId, quantity, selected, s.pricing, s);
}
export function catalogQuoteResult(s: Snapshot, productId: string, quantity: number, selected: string[]) {
  try {
    return { quote: catalogQuote(s, productId, quantity, selected), issue: "" };
  } catch (e) {
    return { quote: undefined, issue: e instanceof Error ? e.message : "Проверьте комплектацию" };
  }
}
