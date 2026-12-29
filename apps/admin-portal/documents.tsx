"use client";
import { useEffect, useState } from "react";
import { Folder, FolderOpen, FileText, Plus, Files } from "lucide-react";
import type { Core } from "../../packages/api-client";
import type { BankDocumentSet, BankTemplate } from "../../packages/contracts/banking";
import { WordExport } from "../../packages/ui/word-export";
import { bankSetup, manualFields, bankFormActivity, formedDocumentText } from "../../packages/contracts/banking";
import { Button, Badge, Modal, Field, Feedback, Table, LinkButton, Card } from "../../packages/ui";
import { DocumentReader } from "../../packages/ui/document-reader";
import { DocumentDetail, SendDocument } from "../../packages/ui/order-tools";
import type { Document } from "../../packages/contracts";
import { setupLinkText } from "./bank-setup";
import { TemplateEditor } from "./template-editor";

type Selection = { kind: "bank" | "set" | "template"; id: string } | { kind: "clients" };
export function DocumentsWorkspace({ core, bankId, setup = false }: { core: Core; bankId?: string; setup?: boolean }) {
  const d = core.data!;
  useEffect(() => {
    const timer = setInterval(() => {
      if (!core.busy) void core.refresh();
    }, 10000);
    return () => clearInterval(timer);
  }, [core]);

  const step = setup && bankId ? bankSetup(d, bankId) : null;
  const createFolder = (id: string): BankDocumentSet => ({ id: "", bankId: id, name: "", active: true, version: 0 });
  const createTemplate = (id: string, setId?: string): BankTemplate => ({
    id: "",
    bankId: id,
    setId,
    title: "",
    body: "",
    active: true,
    version: 0,
  });
  const [selection, setSelection] = useState<Selection>({
    kind: "bank",
    id: bankId || d.banks[0]?.id || "",
  });
  const [folder, setFolder] = useState<BankDocumentSet | null>(() =>
      step?.kind === "new-set" && bankId
        ? createFolder(bankId)
        : step?.kind === "enable-set"
          ? { ...step.folder, active: true }
          : null,
    ),
    [editing, setEditing] = useState<BankTemplate | null>(() =>
      step?.kind === "new-template" && bankId
        ? createTemplate(bankId, step.folder.id)
        : step?.kind === "enable-template"
          ? { ...step.template, active: true }
          : null,
    ),
    [doc, setDoc] = useState<Document | null>(null);
  const [sendOrderId, setSendOrderId] = useState("");
  const sendOrder = d.orders.find((o) => o.id === sendOrderId && o.stage !== "Отменён");
  const template = selection.kind === "template" ? d.bankTemplates.find((t) => t.id === selection.id) : undefined;
  const selectedSet =
    selection.kind === "set"
      ? d.documentSets.find((f) => f.id === selection.id)
      : template
        ? d.documentSets.find((f) => f.id === template.setId)
        : undefined;
  const bank = d.banks.find((b) => b.id === (selection.kind === "bank" ? selection.id : selectedSet?.bankId));
  const folders = d.documentSets.filter((f) => f.bankId === bank?.id);
  const templates = d.bankTemplates.filter(
    (t) => t.bankId === bank?.id && (!selectedSet || t.setId === selectedSet.id),
  );
  const newTemplate = () => setEditing(createTemplate(bank!.id, selectedSet?.id || folders[0]?.id));
  const openSetup = () => {
    if (!step || !bankId) return;
    if (step.kind === "new-set") setFolder(createFolder(bankId));
    if (step.kind === "enable-set") setFolder({ ...step.folder, active: true });
    if (step.kind === "new-template") setEditing(createTemplate(bankId, step.folder.id));
    if (step.kind === "enable-template") setEditing({ ...step.template, active: true });
  };
  return (
    <div className="document-workspace">
      <aside className="document-tree" aria-label="Папки документов">
        <div className="document-tree-title">
          <Files size={18} />
          <strong>Библиотека документов</strong>
        </div>
        <a className="btn secondary bank-library-back" href={bankId ? "#banks/" + bankId : "#banks"}>
          Банки и условия
        </a>
        {!bankId && (
          <button
            className={"tree-item " + (selection.kind === "clients" ? "selected" : "")}
            onClick={() => setSelection({ kind: "clients" })}
          >
            <FileText size={17} />
            Документы клиентов <span>{d.documents.filter((x) => x.status === "На проверке").length || ""}</span>
          </button>
        )}
        <div className="separator" />
        <p className="small muted">Банки и комплекты</p>
        {d.banks
          .filter((b) => !bankId || b.id === bankId)
          .map((b) => (
            <details key={b.id} open className="tree-bank">
              <summary>
                <Folder size={17} />
                <button
                  className={"tree-label " + (selection.kind === "bank" && selection.id === b.id ? "selected" : "")}
                  onClick={() => setSelection({ kind: "bank", id: b.id })}
                >
                  {b.name}
                </button>
              </summary>
              <div className="tree-children">
                {d.documentSets
                  .filter((f) => f.bankId === b.id)
                  .map((f) => (
                    <details key={f.id} open>
                      <summary>
                        <FolderOpen size={16} />
                        <button
                          className={"tree-label " + (selectedSet?.id === f.id ? "selected" : "")}
                          onClick={() => setSelection({ kind: "set", id: f.id })}
                        >
                          {f.name}
                          {!f.active ? " · скрыт" : ""}
                        </button>
                      </summary>
                      <div className="tree-children">
                        {d.bankTemplates
                          .filter((t) => t.setId === f.id)
                          .map((t) => (
                            <button
                              key={t.id}
                              title={t.title}
                              className={"tree-item " + (template?.id === t.id ? "selected" : "")}
                              onClick={() => setSelection({ kind: "template", id: t.id })}
                            >
                              <FileText size={15} />
                              <span>{t.title}</span>
                            </button>
                          ))}
                      </div>
                    </details>
                  ))}
              </div>
            </details>
          ))}
      </aside>
      <section className="document-workspace-main">
        <Feedback core={core} />
        {setup && bankId && (
          <div className="banner-note">
            Для публикации нужен активный комплект и хотя бы один активный документ. Импортируйте бланк банка и отметьте
            поля клиента.{" "}
            <a className="text-button" href={"#banks/" + bankId}>
              Вернуться к условиям банка
            </a>
            {step && (
              <>
                <br />
                Следующий шаг:{" "}
                <button type="button" className="text-button" onClick={openSetup}>
                  {setupLinkText(step)}
                </button>
              </>
            )}
          </div>
        )}
        {selection.kind === "clients" ? (
          <>
            <div className="row wrap">
              <Badge>{d.documents.filter((x) => x.status === "На проверке").length} на проверке</Badge>
            </div>
            <Card title="Отправить документы клиенту">
              <Field label="Клиент / заявка">
                <select value={sendOrderId} onChange={(e) => setSendOrderId(e.target.value)}>
                  <option value="">Выберите заявку</option>
                  {d.orders
                    .filter((o) => o.stage !== "Отменён" && o.bank)
                    .map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.customer} · {o.id} · {o.bank?.name}
                      </option>
                    ))}
                </select>
              </Field>
              {sendOrder && <SendDocument key={sendOrder.id} current={sendOrder} core={core} />}
            </Card>
            <p className="small muted">
              Обновление каждые 10 секунд. Показаны сохранённые действия, а не присутствие клиента онлайн.
            </p>
            <Card>
              <Table
                columns={[
                  "Документ",
                  "Клиент / заказ",
                  "Статус",
                  "Действие клиента",
                  "Последняя активность",
                  "Экспорт",
                ]}
                rows={d.documents.map((x) => [
                  <LinkButton key="title" onClick={() => setDoc(x)}>
                    {x.title}
                    <span className="small muted"> · {x.form?.bank.name || "—"}</span>
                  </LinkButton>,
                  x.customer + " · " + x.orderId,
                  <Badge key="status">{x.status}</Badge>,
                  x.form ? bankFormActivity(x.form) : "—",
                  x.form?.lastActivityAt
                    ? new Date(x.form.lastActivityAt).toLocaleString("ru-RU", {
                        timeZone: "Europe/Moscow",
                      })
                    : "Не начинал",
                  x.form?.generated ? (
                    <WordExport
                      key="export"
                      body={formedDocumentText(x.form)}
                      docxUrl={x.form.resolvedValues ? x.form.template.docxUrl : undefined}
                      values={x.form.resolvedValues}
                      appendix={formedDocumentText(x.form).slice(x.form.generated?.length ?? 0)}
                      name={x.id}
                      label="Готовый DOCX"
                    />
                  ) : (
                    "—"
                  ),
                ])}
              />
            </Card>
          </>
        ) : bank ? (
          <div className="stack">
            <div className="row between wrap">
              <span className="small muted">
                {bank.name}
                {selectedSet ? " / " + selectedSet.name : ""}
                {template ? " / " + template.title : ""}
              </span>
              <div className="row wrap">
                {template ? (
                  <>
                    <Button variant="secondary" onClick={() => setEditing({ ...template })}>
                      Импорт DOCX / настроить поля
                    </Button>
                    <WordExport body={template.body} name={template.title} docxUrl={template.docxUrl} />
                  </>
                ) : (
                  <>
                    <Button variant="secondary" onClick={() => setFolder(createFolder(bank.id))}>
                      <Plus size={16} />
                      Новый комплект
                    </Button>
                    {folders.length > 0 && (
                      <Button onClick={newTemplate}>
                        <Plus size={16} />
                        Новый документ
                      </Button>
                    )}
                  </>
                )}
                {selectedSet && !template && (
                  <Button variant="secondary" onClick={() => setFolder({ ...selectedSet })}>
                    Настройки комплекта
                  </Button>
                )}
              </div>
            </div>
            <div className="banner-note">
              Оператор выбирает и отправляет клиенту нужные шаблоны в любой момент. Редактируемые поля помечены в
              шаблоне; основной текст клиент изменить не может.
            </div>
            {template ? (
              <>
                <div className="row wrap">
                  <Badge>{template.active ? "Активен" : "Отключён"}</Badge>
                  <span className="small muted">
                    Версия {template.version} · Поля клиента: {manualFields(template.body).join(", ")}
                  </span>
                </div>
                <DocumentReader title={template.title} body={template.body} />
              </>
            ) : (
              <>
                {!selectedSet && (
                  <div className="document-folder-grid">
                    {folders.map((f) => (
                      <button
                        className="document-folder"
                        key={f.id}
                        onClick={() => setSelection({ kind: "set", id: f.id })}
                      >
                        <FolderOpen size={26} />
                        <strong>{f.name}</strong>
                        <span className="small muted">
                          {d.bankTemplates.filter((t) => t.setId === f.id).length} документов ·{" "}
                          {f.active ? "Доступен оператору" : "Скрыт"}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                <Card title="Документы комплекта">
                  <Table
                    columns={["Название", "Поля для заполнения", "Статус", "Импорт / экспорт"]}
                    rows={templates.map((t) => [
                      <LinkButton key="title" onClick={() => setSelection({ kind: "template", id: t.id })}>
                        {t.title}
                      </LinkButton>,
                      manualFields(t.body).join(", "),
                      <Badge key="status">{t.active ? "Активен" : "Отключён"}</Badge>,
                      <div key="files" className="row wrap">
                        <Button variant="secondary" onClick={() => setEditing({ ...t })}>
                          Импорт DOCX
                        </Button>
                        <WordExport body={t.body} name={t.title} docxUrl={t.docxUrl} />
                      </div>,
                    ])}
                  />
                </Card>
              </>
            )}
          </div>
        ) : (
          <p>Добавьте банк в разделе «Банки и условия».</p>
        )}
      </section>
      {editing && <TemplateEditor initial={editing} core={core} onClose={() => setEditing(null)} />}
      {folder && (
        <Modal title={folder.id ? "Настройки комплекта" : "Новый комплект"} onClose={() => setFolder(null)}>
          <Feedback core={core} />
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const result = await core.mutate({
                type: "saveDocumentSet",
                folder,
              });
              if (result) {
                setSelection({ kind: "set", id: result.id });
                setFolder(null);
                if (setup && folder.active && !d.bankTemplates.some((t) => t.setId === result.id)) {
                  setEditing(createTemplate(folder.bankId, result.id));
                }
              }
            }}
          >
            <Field label="Название папки / комплекта">
              <input
                required
                maxLength={200}
                value={folder.name}
                onChange={(e) => setFolder({ ...folder, name: e.target.value })}
              />
            </Field>
            <label className="check-row">
              <input
                type="checkbox"
                checked={folder.active}
                onChange={(e) => setFolder({ ...folder, active: e.target.checked })}
              />
              Доступен для отправки клиентам
            </label>
            <Button disabled={core.busy} type="submit">
              Сохранить комплект
            </Button>
          </form>
        </Modal>
      )}
      {doc && <DocumentDetail doc={doc} core={core} admin onClose={() => setDoc(null)} />}
    </div>
  );
}
