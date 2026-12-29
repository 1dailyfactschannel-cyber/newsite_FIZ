"use client";
import type { Core } from "../api-client";
import { money, shortDate, stages, type Order } from "../contracts";
import { paymentStatusLabel } from "../contracts/payment";
import { SendDocument } from "./document-detail";
import { Badge, Button, Card, Feedback, Field, Modal, Progress, Timeline } from "./index";
import { InvoiceSummary } from "./invoice-summary";
import { OrderFinanceEditor } from "./order-finance";
import { RecordWorkspace } from "./record-workspace";
export function OrderDetail({
  order,
  core,
  onClose,
  admin = false,
  page = false,
}: {
  order: Order;
  core: Core;
  onClose: () => void;
  admin?: boolean;
  page?: boolean;
}) {
  const current = core.data?.orders.find((x) => x.id === order.id) || order;
  const i = stages.indexOf(current.stage);
  const summary = (
    <>
      <div className="row between">
        <Badge>{current.stage}</Badge>
        <strong style={{ fontSize: 25 }}>{money(current.amount)}</strong>
      </div>
      <div className="meta-grid">
        {[
          ["Решение", current.product],
          ["Количество", current.quantity],
          ["Тариф", current.plan],
          ["Клиент", current.customer],
          ["Банк", current.bank?.name || "Не выбран (старый заказ)"],
          ["Email", current.email],
          ["Город", current.city],
          ["Оплата", paymentStatusLabel(current, core.data ?? undefined)],
          ["Менеджер", current.manager],
          ["Создан", shortDate(current.created)],
          ["Услуги", current.services || "—"],
        ].map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      {!admin && <InvoiceSummary order={current} core={core} />}
      {current.bank && (
        <p className="banner-note">
          {current.payment === "Оплачено"
            ? "Комплект банка доступен для заполнения в кабинете."
            : "Комплект банка станет доступен после подтверждения оплаты."}
        </p>
      )}
      {current.bank && (
        <a
          className="btn secondary"
          href={(admin ? "/admin" : "/lk?order=" + encodeURIComponent(current.id)) + (admin ? "#documents" : "#forms")}
        >
          Документы банка {current.bank.name}
        </a>
      )}
    </>
  );
  const controls = admin && (
    <div className="stack">
      <Field label="Текущий этап">
        <div>
          <Badge>{current.stage}</Badge>
        </div>
      </Field>
      <Field label="Менеджер">
        <strong>{current.manager}</strong>
      </Field>
      <Field label="Статус оплаты">
        <Badge>{paymentStatusLabel(current, core.data ?? undefined)}</Badge>
        <a href={"/admin#deals/" + current.id}>Открыть расчёты в заявке</a>
      </Field>
      <div className="row wrap">
        <Button
          variant="secondary"
          disabled={core.busy || i <= 0 || i >= stages.length - 2}
          onClick={() =>
            void core.mutate({
              type: "moveOrder",
              id: current.id,
              stage: stages[i - 1],
            })
          }
        >
          Предыдущий этап
        </Button>
        <Button
          disabled={core.busy || i >= stages.length - 2}
          onClick={() =>
            void core.mutate({
              type: "moveOrder",
              id: current.id,
              stage: stages[i + 1],
            })
          }
        >
          Следующий этап
        </Button>
      </div>
    </div>
  );
  const documents = admin && <SendDocument key={current.id} current={current} core={core} />;
  const progress = (
    <Card title="Этапы заказа">
      <Progress stages={stages.slice(0, -1)} current={current.stage} />
    </Card>
  );
  const history = (
    <Card title="История">
      <Timeline history={current.history} />
    </Card>
  );
  if (page)
    return (
      <RecordWorkspace
        settings={
          <>
            <Card title="Управление заказом">{controls}</Card>
            {admin && <OrderFinanceEditor order={current} core={core} />}
          </>
        }
      >
        <Card title="Данные заказа">
          <div className="stack">{summary}</div>
        </Card>
        {progress}
        {admin && <Card title="Документы">{documents}</Card>}
        {history}
      </RecordWorkspace>
    );
  return (
    <Modal title={current.id + " · " + current.customer} onClose={onClose} wide>
      <Feedback core={core} />
      <div className="two-col">
        <div className="stack">
          {summary}
          {controls}
          {documents}
        </div>
        <div>
          {admin && <OrderFinanceEditor order={current} core={core} />}
          {progress}
        </div>
      </div>
      {history}
    </Modal>
  );
}
