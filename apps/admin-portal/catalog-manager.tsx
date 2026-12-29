import { useState } from "react";
import { upload, type Core } from "../../packages/api-client";
import { products, extras } from "../../packages/contracts";
import { catalogItemActive, catalogRevision, isPriced } from "../../packages/contracts/catalog";
import { allProducts, allExtras, type CatalogProduct, type CatalogExtra } from "../../packages/contracts/catalog-items";
import { Badge, Button, Card, Field } from "../../packages/ui";

function CatalogItem({ core, item }: { core: Core; item: { id: string; name: string; title?: string } }) {
  const s = core.data!;
  const [price, setPrice] = useState(String(s.pricing?.[item.id] ?? ""));
  const [active, setActive] = useState(catalogItemActive(s, item.id));
  const [revision] = useState(catalogRevision(s));
  const number = price === "" ? null : Number(price);
  const valid = number === null ? !active : Number.isSafeInteger(number) && number >= 0 && number <= 10000000;
  const dirty = price !== String(s.pricing?.[item.id] ?? "") || active !== catalogItemActive(s, item.id);
  return (
    <Card>
      <form
        className="row wrap"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!valid || !dirty) return;
          await core.mutate({ type: "saveCatalogItem", id: item.id, price: number, active, revision });
        }}
      >
        <div className="grow">
          <strong>{item.name}</strong>
          {item.title && <p className="small muted">{item.title}</p>}
          <Badge>
            {!catalogItemActive(s, item.id) ? "Скрыта" : isPriced(s, item.id) ? "Доступна" : "Цена не задана"}
          </Badge>
        </div>
        <Field label="Стоимость, ₽">
          <input
            type="number"
            min="0"
            max="10000000"
            step="1"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="Не задана"
          />
        </Field>
        <label className="row">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
          Доступна для заказа
        </label>
        <Button type="submit" disabled={core.busy || !dirty || !valid || catalogRevision(s) !== revision}>
          Сохранить
        </Button>
      </form>
      {catalogRevision(s) !== revision && <p role="status">Каталог изменился. Откройте раздел заново.</p>}
    </Card>
  );
}
export function CatalogManager({ core, services = false }: { core: Core; services?: boolean }) {
  const s = core.data!;
  const [creating, setCreating] = useState(false);
  return (
    <div className="stack">
      <div className="row between">
        <span className="muted">Изменения применяются к новым заявкам на сайте и в ЛК.</span>
        <Badge>Версия {catalogRevision(s)}</Badge>
      </div>
      <Button onClick={() => setCreating(!creating)}>
        {creating ? "Закрыть" : services ? "Новая услуга" : "Новая модель"}
      </Button>
      {creating && (
        <CustomItem
          key={"new:" + catalogRevision(s)}
          core={core}
          services={services}
          onDone={() => setCreating(false)}
        />
      )}
      {(services
        ? allExtras(s).filter((x) => !extras.some((e) => e.id === x.id))
        : allProducts(s).filter((x) => !products.some((p) => p.id === x.id))
      ).map((item) => (
        <CustomItem key={item.id + ":" + catalogRevision(s)} core={core} services={services} item={item} />
      ))}
      {(services ? extras : products).map((item) => (
        <CatalogItem key={item.id + ":" + catalogRevision(s)} core={core} item={item} />
      ))}
    </div>
  );
}
function CustomItem({
  core,
  services,
  item,
  onDone,
}: {
  core: Core;
  services: boolean;
  item?: CatalogProduct | CatalogExtra;
  onDone?: () => void;
}) {
  const s = core.data!,
    model = item && "kind" in item ? item : undefined,
    extra = item && "scope" in item ? item : undefined;
  const [name, setName] = useState(item?.name || ""),
    [title, setTitle] = useState(model?.title || ""),
    [description, setDescription] = useState(model?.description || ""),
    [photo, setPhoto] = useState(model?.photo || ""),
    [scope, setScope] = useState(extra?.scope || "physical"),
    [specs, setSpecs] = useState(model?.specs?.map((x) => x.label + ": " + x.value).join("\n") || ""),
    [price, setPrice] = useState(item ? String(s.pricing?.[item.id] ?? "") : ""),
    [active, setActive] = useState(item ? catalogItemActive(s, item.id) : false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [revision] = useState(catalogRevision(s));
  return (
    <Card title={item?.name || (services ? "Новая услуга" : "Новая модель")}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const p = price === "" ? null : Number(price),
            id = item?.id || "";
          const rows = specs
            .split("\n")
            .filter((x) => x.trim())
            .map((x) => {
              const i = x.indexOf(":");
              return { label: i > 0 ? x.slice(0, i).trim() : "", value: i > 0 ? x.slice(i + 1).trim() : "" };
            });
          if (!services && rows.some((r) => !r.label || !r.value)) {
            setError("Характеристики: название: значение, по одной на строку");
            return;
          }
          if (
            await core.mutate(
              services
                ? { type: "saveCatalogService", revision, service: { id, name, scope }, price: p, active }
                : {
                    type: "saveCatalogModel",
                    revision,
                    model: { id, name, title, description, photo, specs: rows, kind: "physical" },
                    price: p,
                    active,
                  },
            )
          )
            onDone?.();
        }}
      >
        <Field label="Название / складская позиция">
          <input value={name} onChange={(e) => setName(e.target.value)} readOnly={!!item} required maxLength={200} />
        </Field>
        {services ? (
          <Field label="Применимость">
            <select value={scope} onChange={(e) => setScope(e.target.value === "all" ? "all" : "physical")}>
              <option value="physical">Онлайн-кассы</option>
              <option value="all">Все продукты</option>
            </select>
          </Field>
        ) : (
          <>
            <Field label="Заголовок">
              <input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} />
            </Field>
            <Field label="Описание">
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} />
            </Field>
            <Field label="Характеристики (название: значение)">
              <textarea value={specs} onChange={(e) => setSpecs(e.target.value)} rows={3} />
            </Field>
            <Field label="Фото">
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                disabled={busy}
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  setBusy(true);
                  try {
                    setPhoto((await upload(f, "admin", "publication")).url);
                  } catch {
                    setError("Не удалось загрузить фото");
                  } finally {
                    setBusy(false);
                  }
                }}
              />
            </Field>
            {photo && (
              <p>
                <a href={photo + "?role=admin"} target="_blank" rel="noreferrer">
                  Фото загружено
                </a>{" "}
                <Button variant="secondary" onClick={() => setPhoto("")}>
                  Удалить
                </Button>
              </p>
            )}
          </>
        )}
        <div className="row wrap">
          <Field label="Цена, ₽">
            <input
              type="number"
              min="0"
              max="10000000"
              step="1"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              required={active}
            />
          </Field>
          <label>
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Опубликовать
          </label>
          <Button type="submit" disabled={busy || core.busy || revision !== catalogRevision(s)}>
            Сохранить
          </Button>
        </div>
        {error && <p role="alert">{error}</p>}
      </form>
    </Card>
  );
}
