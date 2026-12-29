"use client";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { type Core } from "../../packages/api-client";
import { money, type Order } from "../../packages/contracts";
import { columnFor, getCRM } from "../../packages/contracts/crm-view";
import { Badge, Button, Card, Empty, Field, LinkButton, SearchBox, Table } from "../../packages/ui";
import { CompactSelect } from "../../packages/ui/compact-select";
import { OrderFinanceEditor } from "../../packages/ui/order-finance";
import { DocumentDetail, SendDocument } from "../../packages/ui/order-tools";

export function OperatorOrders({
  core,
  section = "Заявки",
  selectedId,
  onSelect,
}: {
  core: Core;
  section?: "Заявки" | "Документы" | "Финансы";
  selectedId?: string;
  onSelect?: (id: string) => void;
}) {
  const data = core.data!,
    profile = data.operator!,
    rights = profile.rights,
    actions = profile.access.actions;
  const [internalSelected, setInternalSelected] = useState(""),
    [docId, setDoc] = useState("");
  const [query, setQuery] = useState(""),
    [stage, setStage] = useState("");
  const selected = selectedId ?? internalSelected;
  const select = (id: string) => {
    setDoc("");
    if (onSelect) onSelect(id);
    else setInternalSelected(id);
  };
  const order = data.orders.find((o) => o.id === selected);
  const matches = data.orders.filter(
    (o) =>
      (!stage || o.stage === stage) &&
      [o.id, o.customer, o.email, o.product, o.manager].join(" ").toLowerCase().includes(query.trim().toLowerCase()),
  );
  const docs = data.documents.filter((d) => d.orderId === order?.id);
  const doc = docs.find((d) => d.id === docId);
  if (!rights.includes(section)) return <Empty text="У вашей роли нет доступа к разделу." />;
  const finance = rights.includes("Финансы"),
    documents = rights.includes("Документы"),
    sales = rights.includes("Заявки");
  return (
    <div className="stack">
      {selected && !order ? (
        <Card>
          <Empty text="Заявка недоступна или не найдена" />
          <Button variant="secondary" onClick={() => select("")}>
            К списку
          </Button>
        </Card>
      ) : !order ? (
        <Card>
          <div className="toolbar">
            <SearchBox value={query} onChange={setQuery} placeholder="Поиск заявок" />
            <CompactSelect
              label="Этап заявки"
              value={stage}
              onChange={setStage}
              options={[...new Set(data.orders.map((o) => o.stage))]}
              placeholder="Все этапы"
            />
            <span className="grow" />
            <small className="muted">Найдено: {matches.length}</small>
          </div>
          {matches.length ? (
            <Table
              columns={["Заявка", "Клиент", "Ответственный", "Этап", ...(finance ? ["Оплата", "Сумма"] : [])]}
              rows={matches.map((o) => [
                <LinkButton key={o.id} onClick={() => select(o.id)}>
                  {o.id}
                </LinkButton>,
                o.customer,
                o.manager,
                <Badge key="stage">{o.stage}</Badge>,
                ...(finance ? [<Badge key="payment">{o.payment}</Badge>, money(o.amount)] : []),
              ])}
            />
          ) : (
            <Empty text={data.orders.length ? "Нет заявок по выбранным фильтрам" : "Нет доступных заявок"} />
          )}
        </Card>
      ) : (
        <>
          <div className="toolbar operator-detail-toolbar">
            <button type="button" className="btn secondary" onClick={() => select("")}>
              <ArrowLeft size={16} />К списку
            </button>
            <span className="muted">{order.id}</span>
          </div>
          <OperatorOrder key={order.id} order={order} core={core} sales={sales && section === "Заявки"} />
          {documents && section !== "Финансы" && (
            <Card title="Документы">
              <div className="stack">
                {docs.map((d) => (
                  <div key={d.id} className="row between">
                    <LinkButton onClick={() => setDoc(d.id)}>{d.title}</LinkButton>
                    <Badge>{d.status}</Badge>
                  </div>
                ))}
                {actions.includes("sendDocuments") && <SendDocument key={order.id} current={order} core={core} />}
              </div>
            </Card>
          )}
          {finance && section !== "Документы" && (
            <OrderFinanceEditor
              order={order}
              core={core}
              serviceDates={false}
              finalDocuments={actions.includes("finalDocument")}
              invoiceAction={actions.includes("invoice")}
            />
          )}
        </>
      )}
      {documents && doc && (
        <DocumentDetail
          doc={doc}
          core={core}
          admin
          review={!!doc.form && actions.includes("reviewDocuments")}
          onClose={() => setDoc("")}
        />
      )}
    </div>
  );
}
function OperatorOrder({ order, core, sales }: { order: Order; core: Core; sales: boolean }) {
  const data = core.data!,
    crm = getCRM(data),
    profile = data.operator!,
    r = crm.records[order.id],
    actions = profile.access.actions;
  const [comment, setComment] = useState("");
  if (!r) return null;
  const col = columnFor(order, r, crm.config),
    allowed = profile.allowedMoves[order.id] ?? [];
  const bankReady = profile.bankReadyIds.includes(order.id);
  return (
    <Card title={order.id + " · " + order.customer}>
      <div className="stack">
        <div className="row wrap">
          <Badge>{col.name}</Badge>
          {profile.rights.includes("Финансы") && (
            <>
              <Badge>{order.payment}</Badge>
              <strong>{money(order.amount)}</strong>
            </>
          )}
        </div>
        <p>
          {order.product} · {order.plan} · {order.services}
        </p>
        <div className="row wrap">
          <span>{order.contactName || order.customer}</span>
          <span>{r.details.phone}</span>
          <span>{order.email}</span>
        </div>
        {sales && actions.includes("move") && (
          <Field label="Этап">
            <select
              value={col.id}
              disabled={core.busy}
              onChange={(e) => void core.mutate({ type: "moveCRM", id: order.id, column: e.target.value })}
            >
              {crm.config.columns
                .filter((c) => c.id === col.id || allowed.includes(c.id))
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </Field>
        )}
        {actions.includes("bankStatus") && (
          <Field label="Статус банка">
            <select
              value={r.details.bankStatus || "Ожидание"}
              disabled={core.busy || !bankReady}
              onChange={(e) => {
                const bankStatus = ["Ожидание", "На проверке", "Одобрено", "Отклонено", "Подключено"] as const;
                const value = bankStatus.find((v) => v === e.target.value);
                if (value)
                  void core.mutate({ type: "setBankStatus", id: order.id, revision: r.revision, bankStatus: value });
              }}
            >
              {["Ожидание", "На проверке", "Одобрено", "Отклонено", "Подключено"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </Field>
        )}
        {sales && actions.includes("comment") && (
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                comment.trim() &&
                (await core.mutate({
                  type: "addCRM",
                  id: order.id,
                  item: { kind: "Комментарий", body: comment, who: "", due: "", repeat: "Нет" },
                }))
              )
                setComment("");
            }}
          >
            <Field label="Комментарий">
              <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={2000} />
            </Field>
            <Button disabled={!comment.trim() || core.busy} type="submit">
              Добавить комментарий
            </Button>
          </form>
        )}
        {sales &&
          r.items
            .filter((i) => i.kind === "Комментарий")
            .map((i) => (
              <div key={i.id} className="list-item">
                <p>{i.body}</p>
                <small>{new Date(i.created).toLocaleString("ru-RU")}</small>
              </div>
            ))}
      </div>
    </Card>
  );
}
