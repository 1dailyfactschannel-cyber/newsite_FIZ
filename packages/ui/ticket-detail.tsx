"use client";
import { useState } from "react";
import type { Core } from "../api-client";
import { ticketStages, type Ticket } from "../contracts";
import { Badge, Button, Card, Feedback, Field, Modal, Timeline } from "./index";
import { RecordWorkspace } from "./record-workspace";
export function TicketDetail({
  ticket,
  core,
  onClose,
  editable = false,
  service = false,
  page = false,
}: {
  ticket: Ticket;
  core: Core;
  onClose: () => void;
  editable?: boolean;
  service?: boolean;
  page?: boolean;
}) {
  const current = core.data?.tickets.find((x) => x.id === ticket.id) || ticket;
  const [status, setStatus] = useState(current.status),
    [partner, setPartner] = useState(current.partner),
    [engineerId, setEngineer] = useState(current.engineerId || ""),
    [message, setMessage] = useState("");
  const summary = (
    <div className="stack">
      <div className="row wrap">
        <Badge>{current.status}</Badge>
        <Badge>{current.priority}</Badge>
        <span className="muted">{current.kind}</span>
      </div>
      <p>
        <strong>{current.customer}</strong> · {current.orderId || "Без заказа"}
      </p>
      <div className="banner-note">{current.message}</div>
    </div>
  );
  const settings = (
    <div className="stack">
      <Field label="Статус">
        <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
          {ticketStages.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </Field>
      <Field label={service ? "Исполнитель" : "Сервисный центр"}>
        <select
          value={partner}
          onChange={(e) => {
            setPartner(e.target.value);
            setEngineer("");
          }}
        >
          <option value="">Производитель / служба поддержки</option>
          {core.data?.partners
            .filter((p) => p.status === "Аккредитован" && (!service || p.id === current.partner))
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
        </select>
      </Field>
      {partner && (
        <Field label="Инженер">
          <select value={engineerId} onChange={(e) => setEngineer(e.target.value)}>
            <option value="">Не назначен</option>
            {core.data?.engineers
              .filter((e) => e.partner === partner && e.active)
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} · {e.specialty}
                </option>
              ))}
          </select>
        </Field>
      )}
    </div>
  );
  const comment = (
    <Field label="Комментарий к обращению">
      <textarea
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Напишите результат диагностики или ответ"
      />
    </Field>
  );
  const save = (
    <div className="form-actions">
      <Button type="submit" disabled={core.busy}>
        Сохранить
      </Button>
    </div>
  );
  const history = <Timeline history={current.history} />;
  const content = page ? (
    <RecordWorkspace
      settings={
        <>
          <Card title="Управление обращением">
            {editable && settings}
            {editable && save}
          </Card>
          <Card title="Сведения">
            <div className="stack">
              <Field label="Приоритет">
                <div>
                  <Badge>{current.priority}</Badge>
                </div>
              </Field>
              <Field label="Категория">
                <strong>{current.kind}</strong>
              </Field>
              <Field label="Клиент">
                <strong>{current.customer}</strong>
              </Field>
              <Field label="Заказ">
                <strong>{current.orderId || "Без заказа"}</strong>
              </Field>
              <Field label="Ответственный">
                <strong>{current.owner}</strong>
              </Field>
            </div>
          </Card>
        </>
      }
    >
      <Card title="Описание обращения">{summary}</Card>
      {editable && <Card title="Добавить комментарий">{comment}</Card>}
      <Card title="История обращения">{history}</Card>
    </RecordWorkspace>
  ) : (
    <div className="stack">
      {summary}
      {editable && (
        <>
          {settings}
          {comment}
          {save}
        </>
      )}
      <h3 className="section-title">История</h3>
      {history}
    </div>
  );
  const form = editable ? (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          await core.mutate({
            type: "updateTicket",
            id: current.id,
            status,
            partner,
            engineerId,
            message,
          })
        ) {
          setMessage("");
          if (service && !partner) onClose();
        }
      }}
    >
      {content}
    </form>
  ) : (
    content
  );
  if (page) return form;
  return (
    <Modal title={current.id + " · " + current.subject} onClose={onClose}>
      <Feedback core={core} />
      {form}
    </Modal>
  );
}
