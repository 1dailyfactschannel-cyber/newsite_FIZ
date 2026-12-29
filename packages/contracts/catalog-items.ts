import { products, extras, type Snapshot } from "./index";
export type CatalogProduct = {
  id: string;
  name: string;
  title: string;
  description: string;
  photo: string;
  specs?: { label: string; value: string }[];
  kind: "physical" | "software";
};
export type CatalogExtra = { id: string; name: string; scope: "physical" | "all" };
export const allProducts = (s?: Pick<Snapshot, "catalogModels">): CatalogProduct[] => [
  ...products.map((p) => ({ ...p, kind: p.id === "pos3" ? ("physical" as const) : ("software" as const) })),
  ...(s?.catalogModels ?? []),
];
export const allExtras = (s?: Pick<Snapshot, "catalogServices">): CatalogExtra[] => [
  ...extras.map((e) => ({
    ...e,
    scope: ["setup", "training"].includes(e.id) ? ("all" as const) : ("physical" as const),
  })),
  ...(s?.catalogServices ?? []),
];
export const physicalProduct = (id: string, s?: Snapshot) =>
  allProducts(s).find((p) => p.id === id)?.kind === "physical";
export const productPhoto = (p: CatalogProduct, base = "/store") =>
  p.photo.startsWith("/api/media/") ? p.photo : p.photo ? base + p.photo : "";
