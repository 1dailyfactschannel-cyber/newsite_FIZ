"use client";
import { useState } from "react";
import type { Document } from "../contracts";
import type { Core } from "../api-client";
import { formedDocumentText, currentFormStep, bankFormActivity } from "../contracts/banking";
import { Modal, Field, Button, Badge, Feedback } from "./index";
import { DocumentReader } from "./document-reader";
import { WordExport } from "./word-export";
const date = (v: string) => new Date(v).toLocaleString("ru-RU", { timeZone: "Europe/Moscow" });
export function BankDocument({
  doc,
  core,
  onClose,
  admin = false,
  review = true,
}: {
  doc: Document;
  core: Core;
  onClose: () => void;
  admin?: boolean;
  review?: boolean;
}) {
  const f = doc.form!,
    order = core.data?.orders.find((o) => o.id === doc.orderId);
  const step = currentFormStep(f),
    field = f.fields[step],
    available = !!order && order.stage !== "Отменён";
  const requiresSignature = f.template.purpose !== "questionnaire";
  const [value, setValue] = useState(field?.value || ""),
    [comment, setComment] = useState("");
  const canEdit = !admin && available && !f.signedAt && doc.status !== "Принят" && doc.status !== "На проверке";
  const ref = { id: doc.id, revision: f.revision };
  const fieldValues: Record<string, string> = {
    Организация: order?.contactName ? "" : order?.customer || doc.customer,
    Город: order?.city || "",
    Email: order?.email || "",
    Заказ: doc.orderId,
    Банк: f.bank.name,
    ...Object.fromEntries(f.fields.map((x, i) => [x.label, !admin && i === step ? value : x.value])),
  };
  const signedText = formedDocumentText(f);
  return (
    <Modal title={doc.title} onClose={onClose} wide>
      <Feedback core={core} />
      <div className="stack">
        <div className="row between wrap">
          <span>
            {f.bank.name} · {doc.orderId} · шаблон v{f.template.version}
          </span>
          <Badge>{doc.status}</Badge>
        </div>
        <div className="banner-note">
          {requiresSignature && "Подтверждение ознакомления не является электронной подписью. "}Отправка идёт оператору
          в CRM, не напрямую в банк.
        </div>
        {!available && <div className="notice">Заполнение недоступно: заявка отменена или отсутствует.</div>}
        {doc.notes && <div className="notice">{doc.notes}</div>}
        {admin && (
          <div className="document-operator-progress">
            <strong>{bankFormActivity(f)}</strong>
            <p>
              Заполнено {f.fields.filter((x) => x.value.trim()).length} из {f.fields.length} полей.{" "}
              {f.lastActivityAt
                ? "Последнее действие: " + date(f.lastActivityAt)
                : "Пока нет сохранённых отметок активности."}
            </p>
          </div>
        )}
        {f.generated ? (
          <DocumentReader title={doc.title} body={f.generated} literal />
        ) : (
          <div className={"document-fill-layout " + (!canEdit || !f.startedAt ? "reader-only" : "")}>
            <div className="stack">
              <h3>Текст только для чтения</h3>
              <DocumentReader title={doc.title} body={f.template.body} values={fieldValues} />
            </div>
            {canEdit && !f.startedAt && (
              <Button disabled={core.busy} onClick={() => void core.mutate({ type: "openBankForm", ...ref })}>
                Заполнить
              </Button>
            )}
            {canEdit && f.startedAt && (
              <section className="document-fields stack" aria-label="Пошаговое заполнение">
                {field ? (
                  <form
                    className="stack"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await core.mutate({ type: "saveBankField", ...ref, value, direction: "next" });
                    }}
                  >
                    <span className="small muted">
                      Шаг {step + 1} из {f.fields.length}
                    </span>
                    <progress value={step} max={f.fields.length} aria-label="Прогресс заполнения" />
                    <h3>Заполните поле «{field.label}»</h3>
                    <Field label={field.label}>
                      <input
                        key={field.label}
                        required
                        disabled={core.busy}
                        maxLength={500}
                        value={value}
                        onChange={(e) => setValue(e.target.value)}
                      />
                    </Field>
                    <p className="small muted">Нажмите «Далее», чтобы сохранить ответ и перейти к следующему полю.</p>
                    <div className="row between wrap">
                      <Button
                        variant="secondary"
                        disabled={core.busy || step === 0}
                        onClick={() => void core.mutate({ type: "saveBankField", ...ref, value, direction: "back" })}
                      >
                        Назад
                      </Button>
                      <Button type="submit" disabled={core.busy || !value.trim()}>
                        Далее
                      </Button>
                    </div>
                    <Button
                      variant="secondary"
                      disabled={core.busy}
                      onClick={async () => {
                        if (await core.mutate({ type: "saveBankField", ...ref, value, direction: "stay" })) onClose();
                      }}
                    >
                      Сохранить черновик
                    </Button>
                  </form>
                ) : (
                  <div className="stack">
                    <h3>Все поля заполнены</h3>
                    <dl className="wizard-summary">
                      {f.fields.map((x) => (
                        <div key={x.label}>
                          <dt>{x.label}</dt>
                          <dd>{x.value}</dd>
                        </div>
                      ))}
                    </dl>
                    <Button
                      disabled={core.busy}
                      onClick={() =>
                        void core.mutate({
                          type: "fillBankForm",
                          ...ref,
                          values: f.fields.map((x) => x.value),
                          generate: true,
                        })
                      }
                    >
                      Сформировать документ
                    </Button>
                    <Button
                      variant="secondary"
                      disabled={core.busy}
                      onClick={() =>
                        void core.mutate({ type: "setBankFormStep", ...ref, step: Math.max(0, f.fields.length - 1) })
                      }
                    >
                      Вернуться к полям
                    </Button>
                  </div>
                )}
              </section>
            )}
          </div>
        )}
        {!admin && available && f.generated && !f.signedAt && !f.submittedAt && (
          <div className="stack document-sign">
            <h3>{requiresSignature ? "Ознакомьтесь с документом и подпишите" : "Проверьте сформированную анкету"}</h3>
            <p className="small muted">
              После {requiresSignature ? "подписания" : "отправки"} текст и заполненные поля будут заблокированы.
            </p>
            <div className="row wrap">
              {requiresSignature && (
                <Button
                  disabled={core.busy}
                  onClick={() => void core.mutate({ type: "signBankForm", ...ref, signer: "Клиент", confirmed: true })}
                >
                  Подтвердить документ
                </Button>
              )}
              <Button
                variant="secondary"
                disabled={core.busy}
                onClick={() => void core.mutate({ type: "setBankFormStep", ...ref, step: 0 })}
              >
                Изменить поля
              </Button>
            </div>
          </div>
        )}
        {f.signedAt && (
          <div className="notice success" role="status">
            <strong>Документ подтверждён</strong>
            <p>
              {f.signatureId || f.signer} · {date(f.signedAt)}
            </p>
          </div>
        )}
        {!admin &&
          available &&
          f.generated &&
          (requiresSignature ? !!f.signedAt : doc.status === "Сформирован") &&
          !f.submittedAt && (
            <Button disabled={core.busy} onClick={() => void core.mutate({ type: "submitBankForm", ...ref })}>
              Отправить документ на проверку
            </Button>
          )}
        {f.submittedAt && (
          <div className="notice success" role="status">
            Документ отправлен на проверку · {date(f.submittedAt)}
          </div>
        )}
        {f.generated && (
          <WordExport
            body={signedText}
            name={doc.id}
            docxUrl={f.resolvedValues ? f.template.docxUrl : undefined}
            values={f.resolvedValues}
            appendix={signedText.slice(f.generated?.length ?? 0)}
            label="Скачать готовый DOCX"
          />
        )}
        {admin && review && available && doc.status === "На проверке" && (
          <div className="stack">
            <Field label="Комментарий проверки / причина возврата">
              <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={2000} />
            </Field>
            <div className="row wrap">
              <Button
                disabled={core.busy}
                onClick={() => void core.mutate({ type: "reviewBankForm", ...ref, accept: true, comment })}
              >
                Принять документ
              </Button>
              <Button
                variant="secondary"
                disabled={core.busy || !comment.trim()}
                onClick={() => void core.mutate({ type: "reviewBankForm", ...ref, accept: false, comment })}
              >
                Вернуть на доработку
              </Button>
            </div>
          </div>
        )}
        {admin && (
          <details open>
            <summary>История действий клиента и оператора</summary>
            <ol className="document-events">
              {f.events?.map((e, i) => (
                <li key={i}>
                  <strong>{e.action}</strong>
                  <time>{date(e.at)}</time>
                </li>
              ))}
            </ol>
            {!f.events?.length && <p className="muted">Для этого документа ещё нет сохранённых действий.</p>}
          </details>
        )}
        {f.previous.length > 0 && (
          <details>
            <summary>Предыдущие отправленные версии ({f.previous.length})</summary>
            {f.previous.map((v, i) => (
              <div key={i}>
                <p>
                  {v.signer || "Анкета"} · {date(v.signedAt || v.submittedAt || doc.updated)} · {v.comment}
                </p>
                <WordExport
                  body={v.text}
                  name={doc.id + "-revision-" + i}
                  docxUrl={v.resolvedValues ? f.template.docxUrl : undefined}
                  values={v.resolvedValues}
                  appendix={
                    v.signedAt
                      ? "Подтверждение ознакомления: " +
                        (v.signatureId || v.signer) +
                        " · " +
                        v.signedAt +
                        " (не электронная подпись)"
                      : ""
                  }
                />
                <DocumentReader title="Предыдущая версия" body={v.text} literal />
              </div>
            ))}
          </details>
        )}
      </div>
    </Modal>
  );
}
