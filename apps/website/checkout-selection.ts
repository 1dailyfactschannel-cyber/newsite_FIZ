import { extras, products } from "../../packages/contracts";
import { configure } from "../../packages/contracts/configuration";

export type WebsiteProduct = (typeof products)[number]["id"];
export type Selection = {
  product: WebsiteProduct;
  plan: string;
  quantity?: number;
  selected?: string[];
  bankId?: string;
};
type Params = Record<string, string | string[] | undefined>;

export const productPath = (product: string) =>
  product === "softpos" ? "/cloud" : product === "pos3" ? "/" : "/catalog/" + encodeURIComponent(product);
export function checkoutHref(product: WebsiteProduct, plan = "") {
  return (
    productPath(product) +
    "?" +
    new URLSearchParams({ product, plan, extras: configure(product).join(",") }) +
    "#configure"
  );
}
export function readSelection(params: Params, product: WebsiteProduct): Selection | null {
  if (params.product !== product || typeof params.plan !== "string") return null;
  const quantity = Number(params.qty);
  const selected = typeof params.extras === "string" ? params.extras.split(",") : undefined;
  return {
    product,
    plan: params.plan,
    bankId: typeof params.bank === "string" ? params.bank : undefined,
    quantity: Number.isInteger(quantity) && quantity > 0 && quantity <= 100 ? quantity : 1,
    selected: selected
      ? [...configure(product, selected), ...selected.filter((id) => !extras.some((e) => e.id === id))]
      : configure(product),
  };
}
export function selectionQuery(params: Params) {
  const query = new URLSearchParams();
  for (const key of ["product", "plan", "qty", "extras", "bank"]) {
    if (typeof params[key] === "string") query.set(key, params[key]);
  }
  return query.toString();
}
