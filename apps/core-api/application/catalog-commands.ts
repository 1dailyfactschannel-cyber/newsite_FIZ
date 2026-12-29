import { type Command, type Snapshot } from "../../../packages/contracts";
import { assertCatalogRevision, catalogItemActive, catalogRevision } from "../../../packages/contracts/catalog";
import { allExtras, allProducts } from "../../../packages/contracts/catalog-items";
import { find, uid, type CommandResult } from "./command-helpers";
type LocalCommand = Extract<
  Command,
  { type: "saveCatalogModel" | "saveCatalogService" | "saveCatalogItem" | "savePrice" | "savePlan" }
>;
export function applyCatalogCommands(s: Snapshot, c: LocalCommand): CommandResult {
  let entity: string, action: string;
  switch (c.type) {
    case "saveCatalogModel":
    case "saveCatalogService": {
      assertCatalogRevision(s, c.revision);
      const item = c.type === "saveCatalogModel" ? c.model : c.service;
      const items = c.type === "saveCatalogModel" ? (s.catalogModels ??= []) : (s.catalogServices ??= []);
      const old = items.find((x) => x.id === item.id);
      if (!old && items.length >= 100) throw new Error("Достигнут лимит позиций каталога");
      if (item.id && !old) throw new Error("Позиция не найдена");
      if (old && old.name !== item.name) throw new Error("Название существующей позиции неизменяемо для учёта");
      if (!old && [...allProducts(s), ...allExtras(s)].some((x) => x.name.toLowerCase() === item.name.toLowerCase()))
        throw new Error("Позиция с таким названием уже существует");
      if (c.active && c.price === null) throw new Error("Укажите цену перед публикацией");
      if (c.type === "saveCatalogModel") {
        const value = { ...c.model, id: old?.id || "model-" + uid() };
        if (old) Object.assign(old, value);
        else (s.catalogModels ??= []).push(value);
        entity = value.id;
      } else {
        const value = { ...c.service, id: old?.id || "service-" + uid() };
        if (old) Object.assign(old, value);
        else (s.catalogServices ??= []).push(value);
        entity = value.id;
      }
      if (c.price === null) delete (s.pricing ??= {})[entity];
      else (s.pricing ??= {})[entity] = c.price;
      (s.catalogAvailability ??= {})[entity] = c.active;
      s.catalogRevision = catalogRevision(s) + 1;
      action = "Обновлена позиция каталога";
      break;
    }
    case "saveCatalogItem":
    case "savePrice": {
      if (![...allProducts(s), ...allExtras(s)].some((x) => x.id === c.id)) throw new Error("Позиция не найдена");
      const active = c.type === "saveCatalogItem" ? c.active : catalogItemActive(s, c.id);
      if (c.type === "saveCatalogItem") assertCatalogRevision(s, c.revision);
      if (active && c.price === null) throw new Error("Укажите цену перед включением позиции");
      if (catalogItemActive(s, c.id) === active && (s.pricing?.[c.id] ?? null) === c.price) return { id: c.id };
      if (c.price === null) delete (s.pricing ??= {})[c.id];
      else (s.pricing ??= {})[c.id] = c.price;
      if (c.type === "saveCatalogItem") (s.catalogAvailability ??= {})[c.id] = active;
      s.catalogRevision = catalogRevision(s) + 1;
      entity = c.id;
      action = "Обновлена позиция каталога · " + (active ? "Доступна" : "Скрыта");
      break;
    }
    case "savePlan": {
      const p = c.id
        ? find(s.plans, c.id)
        : { id: uid(), name: c.name, price: c.price, description: c.description, features: c.features, version: 0 };
      if (c.version !== undefined && p.version !== c.version) throw new Error("Тариф изменился. Обновите данные.");
      if (
        c.products &&
        (!c.products.length ||
          new Set(c.products).size !== c.products.length ||
          c.products.some((id) => !allProducts(s).some((p) => p.id === id)))
      )
        throw new Error("Выберите продукты тарифа");
      if (!c.id) s.plans.push(p);
      entity = p.id;
      action = "Новая версия тарифа";
      s.catalogRevision = catalogRevision(s) + 1;
      Object.assign(p, {
        name: c.name,
        price: c.price,
        description: c.description,
        features: c.features,
        ...(c.active !== undefined ? { active: c.active } : {}),
        ...(c.products !== undefined ? { products: c.products } : {}),
        version: p.version + 1,
      });
      break;
    }
  }
  return { entity, action };
}
