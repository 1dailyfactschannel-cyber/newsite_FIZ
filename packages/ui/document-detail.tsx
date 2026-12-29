"use client";
import { useState } from "react";
import type { Core } from "../api-client";
import { type Document, type Order } from "../contracts";
import { activeBankTemplates } from "../contracts/banking";
import { BankDocument } from "./bank-document";
import { Badge, Button, Feedback, Field, Modal } from "./index";
export function LegacyDocumentDetail({
  doc,
  core,
  onClose,
  admin = false,
}: {
  doc: Document;
  core: Core;
  onClose: () => void;
  admin?: boolean;
}) {
  const d = core.data?.documents.find((x) => x.id === doc.id) || doc;
  const [notes, setNotes] = useState(d.notes),
    [status, setStatus] = useState(d.status);
  return (
    <Modal title={d.title} onClose={onClose}>
      <Feedback core={core} />
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await core.mutate({
              type: "updateDocument",
              id: d.id,
              status: admin ? status : "На проверке",
              notes,
              fileName: d.fileName,
            })
          )
            onClose();
        }}
      >
        <div className="row between">
          <span>
            {d.id} · {d.orderId}
          </span>
          <Badge>{d.status}</Badge>
        </div>
        <Field label={admin ? "Комментарий и сведения" : "Заполните сведения / ответ"}>
          <textarea required value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        {admin && (
          <Field label="Статус проверки">
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              {["Ожидает заполнения", "На проверке", "На доработке", "Принят"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </Field>
        )}
        <div className="banner-note">Этот раздел хранит текстовые сведения. Итоговые файлы добавляет оператор.</div>
        <div className="form-actions">
          <Button type="submit" disabled={core.busy}>
            {admin ? "Сохранить" : "Отправить на проверку"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function DocumentDetail(props: {
  doc: Document;
  core: Core;
  onClose: () => void;
  admin?: boolean;
  review?: boolean;
}) {
  const doc = props.core.data?.documents.find((d) => d.id === props.doc.id) || props.doc;
  if (doc.finalFile)
    return (
      <Modal title={doc.title} onClose={props.onClose}>
        <div className="stack">
          <div className="row between">
            <span>
              {doc.id} · {doc.orderId}
            </span>
            <Badge>{doc.status}</Badge>
          </div>
          <p className="small muted">Выданный итоговый документ доступен только для чтения.</p>
          <a href={doc.finalFile.url + (props.admin ? "?role=admin" : "?role=customer")} download={doc.finalFile.name}>
            Скачать {doc.finalFile.name}
          </a>
        </div>
      </Modal>
    );
  if (props.admin && !doc.form && props.review === false)
    return (
      <Modal title={doc.title} onClose={props.onClose}>
        <Badge>{doc.status}</Badge>
        <p>{doc.notes}</p>
      </Modal>
    );
  return doc.form ? (
    <BankDocument {...props} doc={doc} key={doc.id + ":" + doc.form.revision} />
  ) : (
    <LegacyDocumentDetail {...props} />
  );
}

export function SendDocument({ current, core }: { current: Order; core: Core }) {
  const [selection, setSelection] = useState<Record<string, number>>({});
  const data = core.data;
  const templates = data
    ? activeBankTemplates(data, current.bank?.id || "").filter(
        (t) => !data.documents.some((d) => d.orderId === current.id && d.form?.template.id === t.id),
      )
    : [];
  const selected = templates.filter((t) => selection[t.id] === t.version);
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          selected.length &&
          (await core.mutate({
            type: "assignBankTemplates",
            orderId: current.id,
            templates: selected.map((t) => ({ templateId: t.id, version: t.version })),
          }))
        )
          setSelection({});
      }}
    >
      <strong>Отправить документы клиенту</strong>
      {current.stage === "Отменён" ? (
        <p className="small muted">Заявка отменена.</p>
      ) : (
        <>
          <p className="small muted">
            {current.bank?.name || "Банк не выбран"} · {current.customer} · {current.id}
          </p>
          {data?.documentSets
            .filter((f) => f.active && templates.some((t) => t.setId === f.id))
            .map((f) => (
              <fieldset key={f.id} className="stack">
                <legend>{f.name}</legend>
                {templates
                  .filter((t) => t.setId === f.id)
                  .map((t) => (
                    <label key={t.id} className="check-row">
                      <input
                        type="checkbox"
                        checked={selection[t.id] === t.version}
                        disabled={core.busy}
                        onChange={(e) =>
                          setSelection((prev) => {
                            const next = { ...prev };
                            if (e.target.checked) next[t.id] = t.version;
                            else delete next[t.id];
                            return next;
                          })
                        }
                      />
                      {t.title} <span className="small muted">v{t.version}</span>
                    </label>
                  ))}
              </fieldset>
            ))}
          {!templates.length && <p className="small muted">Нет доступных неотправленных шаблонов этого банка.</p>}
          <Button type="submit" disabled={core.busy || !selected.length || selected.length > 100}>
            Отправить клиенту{selected.length ? " (" + selected.length + ")" : ""}
          </Button>
        </>
      )}
    </form>
  );
}
