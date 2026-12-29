import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { type Core } from "../../../packages/api-client";
import { money, shortDate } from "../../../packages/contracts";
import { bankFormActivity } from "../../../packages/contracts/banking";
import { type Config, type Details, type Item } from "../../../packages/contracts/crm";
import { formsReviewed, moveIssue, split, type Row } from "../../../packages/contracts/crm-view";
import {
  activeStockOrder,
  isPhysical,
  orderKit,
  reservations,
  reservedFor,
  returnedFor,
  shippedFor,
} from "../../../packages/contracts/inventory";
import { ops } from "../../../packages/contracts/operations";
import { paymentMethodLabel, paymentStatusLabel } from "../../../packages/contracts/payment";
import { Badge, Button, Card, LinkButton } from "../../../packages/ui";
import { OrderFinanceEditor } from "../../../packages/ui/order-finance";
import { DocumentDetail, SendDocument, TicketCreate } from "../../../packages/ui/order-tools";
import { PaymentHistory } from "../../../packages/ui/payment-history";
import { RecordWorkspace } from "../../../packages/ui/record-workspace";
import { SettlementEditor } from "../operations/settlement-editor";
import { Activity, Chat } from "./deal-activity";
import { DealSettings } from "./deal-settings";
export function Deal({
  row,
  c,
  core,
  tab,
  go,
  active = true,
  onDirty,
}: {
  row: Row;
  c: Config;
  core: Core;
  tab: string;
  go: (tab: string) => void;
  active?: boolean;
  onDirty?: (id: string, dirty: boolean) => void;
}) {
  const { o, r, docs, col } = row,
    s = core.data!,
    digital = !isPhysical(o);
  const [kind, change] = useState<Item["kind"]>("Комментарий"),
    [doc, select] = useState(""),
    [create, toggle] = useState(false);
  const [draft, set] = useState<{ data: Details; base: Details; revision: number } | null>(null);
  const [reason, explain] = useState(""),
    [status, setStatus] = useState(""),
    [saving, setSaving] = useState(false),
    [choices, choose] = useState<string[]>([]),
    [review, showReview] = useState(false);
  const pathRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const path = pathRef.current;
    const step = path?.querySelector<HTMLElement>('[aria-current="step"]');
    if (active && path && step) {
      const area = path.getBoundingClientRect(),
        item = step.getBoundingClientRect();
      if (item.left < area.left || item.right > area.right)
        path.scrollLeft += item.left - area.left - (area.width - item.width) / 2;
    }
  }, [active, o.id, col.id]);
  const d = draft?.data || r.details;
  const patch = (p: Partial<Details>) => {
    setStatus("");
    showReview(false);
    choose([]);
    set({ data: { ...d, ...p }, base: draft?.base ?? r.details, revision: draft?.revision ?? r.revision });
  };
  const auto = ops(s).desk.autosave;
  const conflict = !!draft && draft.revision !== r.revision;
  const attempted = useRef<typeof draft>(null);
  const saveDraft = useCallback(
    async (manual: boolean) => {
      if (!draft || conflict || core.busy || saving) return;
      attempted.current = draft;
      setSaving(true);
      setStatus("");
      let failure = "";
      const result = await core.mutate(
        {
          type: "editCRM",
          id: o.id,
          details: draft.data,
          revision: draft.revision,
          reason: manual ? reason : "Автосохранение",
        },
        (e) => {
          failure = e;
        },
      );
      if (result) {
        set(null);
        explain("");
        setStatus("Сохранено");
      } else {
        setStatus(failure || "Не удалось сохранить");
        if (failure.includes("изменилась")) await core.refresh();
      }
      setSaving(false);
    },
    [draft, conflict, core, saving, o.id, reason],
  );
  useEffect(() => {
    if (
      !active ||
      !draft ||
      !auto ||
      core.busy ||
      saving ||
      conflict ||
      draft === attempted.current ||
      draft.data.owner !== r.details.owner
    )
      return;
    const timer = setTimeout(() => void saveDraft(false), 1300);
    return () => clearTimeout(timer);
  }, [active, draft, auto, core.busy, saving, conflict, r.details.owner, saveDraft]);
  useEffect(() => {
    onDirty?.(o.id, !!draft || saving);
    return () => onDirty?.(o.id, false);
  }, [onDirty, o.id, draft, saving]);
  useEffect(() => {
    if (!draft && !saving) return;
    const guard = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [draft, saving]);
  const tickets = s.tickets.filter((t) => t.orderId === o.id),
    current = docs.find((x) => x.id === doc);
  const action = (v: Item["kind"]) => {
    go(v === "Комментарий" ? "Обзор" : "Задачи");
    change(v);
  };
  const settings = (
    <DealSettings
      {...{
        row,
        c,
        core,
        go,
        d,
        patch,
        draft,
        set,
        reason,
        explain,
        status,
        setStatus,
        saving,
        auto,
        conflict,
        review,
        showReview,
        choices,
        choose,
        saveDraft,
      }}
    />
  );
  const meta = (pairs: string[][]) => (
    <div className="meta-grid">
      {pairs.map(([k, v]) => (
        <div key={k}>
          <small>{k}</small>
          <strong>{v || "—"}</strong>
        </div>
      ))}
    </div>
  );
  const tasks = r.items.filter((i) => i.kind !== "Комментарий");
  const activity = (
    <Card title="Внутренняя работа">
      <div className="stack">
        <div className="segmented">
          {(["Комментарий", "Задача", "Напоминание"] as const).map((x) => (
            <button key={x} className={x === kind ? "active" : ""} onClick={() => change(x)}>
              {x}
            </button>
          ))}
        </div>
        <Activity key={kind} {...{ row, c, core, kind }} />
      </div>
    </Card>
  );
  const list = (
    <Card title="Задачи и напоминания">
      {!tasks.length && <p className="muted">Нет поручений</p>}
      {tasks.map((i) => (
        <div className="list-item" key={i.id}>
          {i.kind === "Задача" ? <a href={"#tasks/" + i.id}>{i.body}</a> : <b>{i.body}</b>}
          <p>
            {i.kind} · {c.people.find((x) => x.id === i.who)?.name} {i.due && new Date(i.due).toLocaleString("ru-RU")}
          </p>
          {i.done ? (
            "Выполнено"
          ) : (
            <LinkButton onClick={() => void core.mutate({ type: "finishCRM", id: o.id, itemId: i.id })}>
              Выполнить
            </LinkButton>
          )}
        </div>
      ))}
    </Card>
  );
  const tabs: Record<string, ReactNode> = {
    Обзор: (
      <>
        <Card title={o.customer} extra={<strong>{money(o.amount)}</strong>}>
          {meta([
            ["Решение", row.cells.product],
            ["Источник", r.source],
            ["Создана", shortDate(o.created)],
            ["Контакт", d.phone || o.email],
          ])}
          <div className="row wrap list-item">
            <Badge>{paymentStatusLabel(o, s)}</Badge>
            <LinkButton onClick={() => action("Задача")}>+ Задача</LinkButton>
            <LinkButton onClick={() => action("Напоминание")}>Напомнить</LinkButton>
            <LinkButton
              onClick={() =>
                patch({
                  watchers: split(d.watchers).includes("me")
                    ? split(d.watchers)
                        .filter((x) => x !== "me")
                        .join(",")
                    : [...split(d.watchers), "me"].join(","),
                })
              }
            >
              {split(d.watchers).includes("me") ? "Не наблюдать" : "Наблюдать"}
            </LinkButton>
          </div>
        </Card>
        {row.next && (
          <Card title="Ближайшее действие">
            <strong>{row.next.body}</strong> · {new Date(row.next.due).toLocaleString("ru-RU")}
          </Card>
        )}
        {activity}
      </>
    ),
    Заказ: (
      <Card title="Состав заказа">
        {meta([
          ["Продукт", o.product],
          ["Количество", String(o.quantity)],
          ["Тариф", o.plan],
          ["Услуги", o.services],
          ["Сумма", money(o.amount)],
        ])}
      </Card>
    ),
    Документы: (
      <>
        <Card title="Документы заявки">
          {!docs.length && <p>Пока нет документов. Выберите шаблоны и направьте их клиенту.</p>}
          {docs.some((x) => x.form) && (
            <p className="small muted">
              Принято {docs.filter((x) => x.form && x.status === "Принят").length} из{" "}
              {docs.filter((x) => x.form).length} документов.
            </p>
          )}
          {docs.map((x) => (
            <div key={x.id} className="list-item">
              <LinkButton onClick={() => select(x.id)}>{x.title}</LinkButton> <Badge>{x.status}</Badge>
              {x.form && (
                <p>
                  {bankFormActivity(x.form)} · {new Date(x.updated).toLocaleString("ru-RU")}
                </p>
              )}
              {x.finalFile && <a href={x.finalFile.url + "?role=admin"}>Скачать файл</a>}
            </div>
          ))}
        </Card>
        <Card>
          <SendDocument key={o.id} current={o} core={core} />
        </Card>
      </>
    ),
    Банк: (
      <Card title={o.bank?.name || "Банк не выбран"}>
        <p>{o.bank?.terms}</p>
        <p>
          {o.bank?.rate} {o.bank?.settlement}
        </p>
        <Badge>{d.bankStatus || "Ожидание"}</Badge>
        <p className="small muted">
          Передайте принятые документы в банк вручную. После отправки отметьте статус; после ответа банка выдайте
          итоговые файлы клиенту в разделе оплаты.
        </p>
        <Button
          disabled={
            core.busy ||
            !!draft ||
            o.payment !== "Оплачено" ||
            !formsReviewed(s, o.id) ||
            !["", "Ожидание", "Отклонено"].includes(r.details.bankStatus)
          }
          onClick={() =>
            void core.mutate({
              type: "editCRM",
              id: o.id,
              revision: r.revision,
              details: { ...r.details, bankStatus: "На проверке" },
              reason: "Оператор подтвердил ручную отправку комплекта в банк",
            })
          }
        >
          Отметить отправку в банк
        </Button>
      </Card>
    ),
    Оплата: (
      <>
        <Card title={money(o.amount)}>
          <Badge>{paymentStatusLabel(o, s)}</Badge>
          <p>Способ оплаты: {paymentMethodLabel(o)}</p>
        </Card>
        <OrderFinanceEditor order={o} core={core} invoiceAction={!draft} />
        <SettlementEditor key={o.id} core={core} order={o} disabled={!!draft} />
        <Card title="История оплаты">
          <PaymentHistory data={s} entries={ops(s).payments.filter((p) => p.order === o.id)} />
        </Card>
      </>
    ),
    ...(!digital
      ? {
          Доставка: (
            <>
              <Card title="Доставка">
                {meta([
                  ["Город", o.city],
                  ["Статус", d.delivery],
                  ["Трек-номер", d.tracking],
                ])}
              </Card>
              {!!o.shipmentTracking?.length && (
                <Card title="Отправления">
                  {o.shipmentTracking.map((t) => (
                    <div key={t.movementId} className="list-item">
                      <strong>
                        {t.status} · {t.carrier || "—"}
                      </strong>
                      <p>
                        {t.trackingNumber || "Трек не задан"}
                        {t.expectedOn ? " · Ожидается " + t.expectedOn : ""}
                      </p>
                    </div>
                  ))}
                  <a href={"#warehouse/" + o.id}>Управление отправлениями</a>
                </Card>
              )}
              <Card title="Комплектация и склад">
                {meta([
                  ["Заказано", String(o.quantity)],
                  ["Зарезервировано", String(reservedFor(s, o.id))],
                  ["Отгружено", String(shippedFor(s, o.id))],
                  ["Возвращено", String(returnedFor(s, o.id))],
                  ["Комплект", orderKit(o).join(", ")],
                ])}
                {reservations(s)
                  .filter((r) => r.orderId === o.id)
                  .map((r) => (
                    <p key={r.warehouse + r.sku}>
                      {r.warehouse} · {r.sku} · {r.qty} шт.
                    </p>
                  ))}
                {(activeStockOrder(s, o) || shippedFor(s, o.id) > 0) && (
                  <a className="btn secondary" href={"#warehouse/" + o.id}>
                    Открыть складскую операцию
                  </a>
                )}
                {ops(s)
                  .movements.filter(
                    (m) => ["Отгрузка", "Комплектующая", "Возврат оборудования"].includes(m.kind) && m.order === o.id,
                  )
                  .map((m) => (
                    <p key={m.id}>
                      {shortDate(m.at)} · {m.kind} · {m.sku} · {m.warehouse} · {m.qty} шт. {m.serials?.join(", ")}
                    </p>
                  ))}
              </Card>
            </>
          ),
          Устройства: (
            <Card title="Устройства клиента">
              <p>{d.serial}</p>
              {s.devices
                .filter(
                  (x) =>
                    x.orderId === o.id ||
                    (!!o.customerId && x.customerId === o.customerId) ||
                    (!o.customerId && !x.customerId && x.customer === o.customer),
                )
                .map((x) => (
                  <p key={x.id}>
                    <a href={"#devices/" + x.id}>
                      {x.model} · {x.serial}
                    </a>{" "}
                    · {x.status}
                    {x.orderId === o.id ? " · Из этой заявки" : ""}
                  </p>
                ))}
            </Card>
          ),
        }
      : {}),
    Задачи: (
      <>
        {activity}
        {list}
      </>
    ),
    Чат: (
      <>
        <Button onClick={() => toggle(true)}>Новое обращение</Button>
        {tickets.map((t) => (
          <Chat key={t.id} ticket={t} core={core} />
        ))}
      </>
    ),
  };
  return (
    <>
      <div className="crm-path" ref={pathRef} role="group" aria-label="Этапы заявки">
        {c.columns
          .filter((x) => !digital || !["Доставка", "Комплектация"].includes(x.stage))
          .map((x) => (
            <button
              key={x.id}
              disabled={core.busy || !!draft || !!moveIssue(s, o, x.id) || x.id === col.id}
              title={draft ? "Сохраните параметры" : moveIssue(s, o, x.id) || "Перейти на этап"}
              style={{
                borderBottomColor: x.color,
                ...(x.id === col.id ? { background: x.color + "20", fontWeight: 700 } : {}),
              }}
              aria-current={x.id === col.id ? "step" : undefined}
              onClick={() => {
                const reason = x.stage === "Отменён" ? prompt("Причина отказа") : "";
                if (reason !== null)
                  void core.mutate({
                    type: "moveCRM",
                    id: o.id,
                    column: x.id,
                    reason,
                  });
              }}
            >
              {x.name}
            </button>
          ))}
      </div>
      <RecordWorkspace settings={settings}>
        <nav className="crm-tabs" aria-label="Разделы заявки">
          {Object.keys(tabs).map((x) => (
            <button key={x} className={tab === x ? "active" : ""} onClick={() => go(x)}>
              {x}
              {x === "Документы" ? " · " + docs.length : ""}
            </button>
          ))}
        </nav>
        {tabs[tab] ?? tabs["Обзор"]}
      </RecordWorkspace>
      {current && <DocumentDetail admin doc={current} core={core} onClose={() => select("")} />}
      {create && (
        <TicketCreate
          core={core}
          customers={[o.customer]}
          selectedCustomer={o.customer}
          initialOrder={o.id}
          onClose={() => toggle(false)}
        />
      )}
    </>
  );
}
