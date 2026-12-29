"use client";
import type { Core } from "../../packages/api-client";
import type { Document, Order } from "../../packages/contracts";
import { bankFormActivity } from "../../packages/contracts/banking";
import { Badge, Card, Empty, LinkButton, Table } from "../../packages/ui";
export function orderForms(core: Core, orders: Order[]) {
  const ids = new Set(orders.filter((o) => o.stage !== "Отменён").map((o) => o.id));
  return core.data?.documents.filter((d) => !!d.form && ids.has(d.orderId)) || [];
}
export function OrderForms({ forms, onOpen }: { forms: Document[]; onOpen: (doc: Document) => void }) {
  return (
    <Card title="Анкеты и документы по заказам">
      {forms.length ? (
        <Table
          columns={["Документ", "Заказ", "Статус", "Действие"]}
          rows={forms.map((doc) => [
            <div key="title">
              <strong>{doc.title}</strong>
              <p className="small muted">
                {doc.form?.template.purpose === "questionnaire" ? "Анкета" : "Банковский документ"}
              </p>
            </div>,
            doc.orderId,
            <Badge key="status">{doc.status}</Badge>,
            <LinkButton key="open" onClick={() => onOpen(doc)}>
              {doc.status === "Ожидает заполнения"
                ? "Открыть"
                : ["Заполняется", "Черновик", "На доработке", "Готов к формированию"].includes(doc.status)
                  ? "Продолжить"
                  : "Просмотреть"}
            </LinkButton>,
          ])}
        />
      ) : (
        <Empty text="Документы появятся, когда оператор направит их вам." />
      )}
      {forms.some((d) => d.status === "На проверке") && (
        <p className="small muted">Отправленные документы проверяет оператор.</p>
      )}
    </Card>
  );
}
export function PendingForms({ forms, onOpen }: { forms: Document[]; onOpen: (doc: Document) => void }) {
  const pending = forms.filter((d) => !["Принят", "На проверке"].includes(d.status));
  return pending.length ? (
    <>
      {pending.map((doc) => (
        <div key={doc.id} className="list-item">
          <div className="row between">
            <LinkButton onClick={() => onOpen(doc)}>{doc.title}</LinkButton>
            <Badge>{doc.status}</Badge>
          </div>
          <p className="small muted">
            {doc.orderId} · {bankFormActivity(doc.form!)}
          </p>
        </div>
      ))}
    </>
  ) : (
    <Empty text="Нет документов, требующих заполнения" />
  );
}
