"use client";
import { useState } from "react";
import Image from "next/image";
import { type Core } from "../../packages/api-client";
import { type Article, type Plan, type Partner, shortDate, money } from "../../packages/contracts";
import { Card, Button, Table, Field, Modal, Feedback, Badge, LinkButton, SearchBox } from "../../packages/ui";
import { RichEditor, CoverPicker } from "../../packages/ui/editor";
import { CreateAction } from "../../packages/ui/create-action";
export function ContentManager({ core, kind }: { core: Core; kind: "news" | "docs" }) {
  const [edit, setEdit] = useState<Article | null>(null),
    [search, setSearch] = useState(""),
    [status, setStatus] = useState("all"),
    [preview, setPreview] = useState(false);
  const rows =
    core.data?.articles.filter(
      (a) =>
        a.kind === kind &&
        (status === "all" || a.status === status) &&
        (a.title + a.category + a.summary).toLowerCase().includes(search.toLowerCase()),
    ) || [];
  function open(a: Article) {
    setEdit({ ...a });
    setPreview(false);
  }
  function update<K extends keyof Article>(k: K, v: Article[K]) {
    setEdit((old) => (old ? { ...old, [k]: v } : null));
  }
  return (
    <>
      <Card>
        <div className="toolbar">
          <SearchBox value={search} onChange={setSearch} placeholder="Поиск материалов" />
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">Все материалы</option>
            <option value="published">Опубликованные</option>
            <option value="draft">Черновики</option>
          </select>
          <CreateAction
            label={kind === "docs" ? "Создать статью" : "Создать новость"}
            onClick={() =>
              open({
                id: "",
                kind,
                title: "",
                category: kind === "docs" ? "Начало работы" : "Компания",
                summary: "",
                body: "<p></p>",
                status: "draft",
                cover: "",
                updated: new Date().toISOString(),
                position: rows.length,
              })
            }
          />
        </div>
        {kind === "docs" && (
          <div className="banner-note">
            Разделы формируются из категорий статей; порядок задаётся числом. Опубликованные инструкции доступны на
            сайте в разделе «Документация».
          </div>
        )}
        <Table
          columns={["Название", "Раздел", "Статус", "Дата", ""]}
          rows={rows.map((a) => [
            <LinkButton key="title" onClick={() => open(a)}>
              {a.title}
            </LinkButton>,
            a.category,
            <Badge key="status">{a.status === "published" ? "Опубликовано" : "Черновик"}</Badge>,
            shortDate(a.updated),
            <Button key="edit" variant="secondary" onClick={() => open(a)}>
              Редактировать
            </Button>,
          ])}
        />
      </Card>
      {edit && (
        <Modal wide title={edit.id ? "Редактирование материала" : "Новый материал"} onClose={() => setEdit(null)}>
          <Feedback core={core} />
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await core.mutate({ type: "saveArticle", article: edit })) setEdit(null);
            }}
          >
            <div className="tabs">
              <button className={!preview ? "active" : ""} type="button" onClick={() => setPreview(false)}>
                Редактор
              </button>
              <button type="button" className={preview ? "active" : ""} onClick={() => setPreview(true)}>
                Предпросмотр
              </button>
            </div>
            {preview ? (
              <div className="docs-article">
                <h1>{edit.title || "Без заголовка"}</h1>
                <p className="subtitle">{edit.summary}</p>
                {edit.cover && (
                  <Image
                    unoptimized
                    width={1000}
                    height={650}
                    src={edit.cover}
                    alt=""
                    style={{ maxWidth: "100%", height: "auto" }}
                  />
                )}
                <div className="article-body" dangerouslySetInnerHTML={{ __html: edit.body }} />
              </div>
            ) : (
              <>
                <Field label="Заголовок">
                  <input required value={edit.title} onChange={(e) => update("title", e.target.value)} />
                </Field>
                <div className="form-grid">
                  <Field label="Категория / раздел">
                    <input required value={edit.category} onChange={(e) => update("category", e.target.value)} />
                  </Field>
                  <Field label="Порядок">
                    <input
                      type="number"
                      min="0"
                      value={edit.position}
                      onChange={(e) => update("position", Number(e.target.value))}
                    />
                  </Field>
                </div>
                <Field label="Краткое описание">
                  <textarea value={edit.summary} onChange={(e) => update("summary", e.target.value)} />
                </Field>
                <Field label="Обложка">
                  <CoverPicker value={edit.cover} onChange={(v) => update("cover", v)} />
                </Field>
                <label className="field">
                  <span>Содержание</span>
                </label>
                <RichEditor value={edit.body} onChange={(v) => update("body", v)} />
              </>
            )}
            <Field label="Статус публикации">
              <select value={edit.status} onChange={(e) => update("status", e.target.value as Article["status"])}>
                <option value="draft">Черновик</option>
                <option value="published">Опубликовано</option>
              </select>
            </Field>
            <div className="form-actions">
              {edit.id && (
                <Button
                  variant="danger"
                  onClick={async () => {
                    if (
                      confirm("Удалить материал?") &&
                      (await core.mutate({
                        type: "deleteArticle",
                        id: edit.id,
                      }))
                    )
                      setEdit(null);
                  }}
                >
                  Удалить
                </Button>
              )}
              <Button type="submit" disabled={core.busy}>
                {edit.status === "published" ? "Опубликовать" : "Сохранить черновик"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
import { allProducts } from "../../packages/contracts/catalog-items";
export function PlansManager({ core }: { core: Core }) {
  const products = allProducts(core.data ?? undefined);
  const [edit, setEdit] = useState<Plan | null>(null);
  return (
    <>
      <Button
        onClick={() =>
          setEdit({
            id: "",
            name: "",
            price: 0,
            description: "",
            features: "",
            version: 0,
            active: false,
            products: products.map((p) => p.id),
          })
        }
      >
        Новый тариф
      </Button>
      <div className="three-col">
        {core.data?.plans.map((p) => (
          <Card key={p.id} title={p.name}>
            <div className="stack">
              <div className="row wrap">
                <Badge>Версия {p.version}</Badge>
                <Badge>{p.active === false ? "Черновик / скрыт" : "Опубликован"}</Badge>
              </div>
              <small>
                {products
                  .filter((item) => !p.products || p.products.includes(item.id))
                  .map((item) => item.title)
                  .join(" · ")}
              </small>
              <strong style={{ fontSize: 25 }}>{money(p.price)} / мес.</strong>
              <p>{p.description}</p>
              <p style={{ whiteSpace: "pre-line" }}>{p.features}</p>
              <Button variant="secondary" onClick={() => setEdit({ ...p })}>
                Редактировать тариф
              </Button>
            </div>
          </Card>
        ))}
      </div>
      {edit && (
        <Modal title={"Тариф " + edit.name} onClose={() => setEdit(null)}>
          <Feedback core={core} />
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await core.mutate({
                  type: "savePlan",
                  id: edit.id,
                  name: edit.name,
                  price: edit.price,
                  description: edit.description,
                  features: edit.features,
                  active: edit.active !== false,
                  products: edit.products ?? products.map((p) => p.id),
                  version: edit.version,
                })
              )
                setEdit(null);
            }}
          >
            <Field label="Название">
              <input required value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            </Field>
            <Field label="Цена в месяц">
              <input
                type="number"
                min="0"
                required
                value={edit.price}
                onChange={(e) => setEdit({ ...edit, price: Number(e.target.value) })}
              />
            </Field>
            <Field label="Описание">
              <input
                required
                value={edit.description}
                onChange={(e) => setEdit({ ...edit, description: e.target.value })}
              />
            </Field>
            <Field label="Возможности (каждая с новой строки)">
              <textarea value={edit.features} onChange={(e) => setEdit({ ...edit, features: e.target.value })} />
            </Field>
            <Field label="Для каких продуктов">
              <div className="stack">
                {products.map((p) => (
                  <label key={p.id} className="row">
                    <input
                      type="checkbox"
                      checked={(edit.products ?? products.map((x) => x.id)).includes(p.id)}
                      onChange={(e) => {
                        const selected = edit.products ?? products.map((x) => x.id);
                        setEdit({
                          ...edit,
                          products: e.target.checked ? [...selected, p.id] : selected.filter((id) => id !== p.id),
                        });
                      }}
                    />
                    {p.title}
                  </label>
                ))}
              </div>
            </Field>
            <label className="row">
              <input
                type="checkbox"
                checked={edit.active !== false}
                onChange={(e) => setEdit({ ...edit, active: e.target.checked })}
              />
              Опубликовать для новых заявок
            </label>
            <div className="banner-note">
              Сохранение создаёт новую версию тарифа. В оформленных заказах сохраняется название и версия на момент
              покупки.
            </div>
            <Button type="submit" disabled={core.busy || edit.products?.length === 0}>
              Сохранить новую версию
            </Button>
          </form>
        </Modal>
      )}
    </>
  );
}
export function PartnersManager({ core }: { core: Core }) {
  const [edit, setEdit] = useState<Partner | null>(null);
  const blank: Partner = {
    id: "",
    name: "",
    city: "",
    address: "",
    schedule: "",
    services: "",
    price: "",
    fieldService: false,
    status: "На проверке",
    email: "",
  };
  return (
    <>
      <Card>
        <div className="toolbar">
          <CreateAction label="Добавить сервисный центр" onClick={() => setEdit(blank)} />
        </div>
        <Table
          columns={["Партнёр", "Город", "Аккредитация", "Обращения", ""]}
          rows={(core.data?.partners || []).map((p) => [
            <>
              <strong>{p.name}</strong>
              <small>{p.email}</small>
            </>,
            p.city,
            <Badge key="status">{p.status}</Badge>,
            core.data?.tickets.filter((t) => t.partner === p.id).length,
            <Button key="edit" variant="secondary" onClick={() => setEdit({ ...p })}>
              Карточка
            </Button>,
          ])}
        />
      </Card>
      {edit && (
        <Modal wide title={edit.name || "Регистрация сервисного центра"} onClose={() => setEdit(null)}>
          <Feedback core={core} />
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await core.mutate({ type: "savePartner", partner: edit })) setEdit(null);
            }}
          >
            <div className="form-grid">
              {(
                [
                  { k: "name", label: "Название" },
                  { k: "city", label: "Город" },
                  { k: "address", label: "Адрес" },
                  { k: "email", label: "Email" },
                  { k: "schedule", label: "Расписание" },
                  { k: "price", label: "Прайс" },
                ] as const
              ).map((f) => (
                <Field key={f.k} label={f.label}>
                  <input
                    type={f.k === "email" ? "email" : "text"}
                    required={["name", "city", "email"].includes(f.k)}
                    value={edit[f.k]}
                    onChange={(e) => setEdit({ ...edit, [f.k]: e.target.value })}
                  />
                </Field>
              ))}
            </div>
            <Field label="Услуги">
              <textarea value={edit.services} onChange={(e) => setEdit({ ...edit, services: e.target.value })} />
            </Field>
            <label className="check-row">
              <input
                type="checkbox"
                checked={edit.fieldService}
                onChange={(e) => setEdit({ ...edit, fieldService: e.target.checked })}
              />{" "}
              Выездной инженер
            </label>
            <Field label="Статус аккредитации">
              <select value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>
                {["На проверке", "Документы", "Ожидает оплату", "Аккредитован", "Приостановлен"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
            {edit.id && (
              <Card title="Заявки центра">
                <Table
                  columns={["Номер", "Тема", "Статус"]}
                  rows={(core.data?.tickets || [])
                    .filter((t) => t.partner === edit.id)
                    .map((t) => [t.id, t.subject, <Badge key="b">{t.status}</Badge>])}
                />
              </Card>
            )}
            <Button type="submit" disabled={core.busy}>
              Сохранить
            </Button>
          </form>
        </Modal>
      )}
    </>
  );
}
