"use client";
import { useEffect, useState } from "react";
import { Folder, FolderOpen, FileText, Plus, Files } from "lucide-react";
import type { Core } from "../../packages/api-client";
import type {
  BankDocumentSet,
  BankTemplate,
} from "../../packages/contracts/banking";
import { WordExport } from "../../packages/ui/word-export";
import {
  manualFields,
  bankFormActivity,
} from "../../packages/contracts/banking";
import {
  Button,
  Badge,
  Modal,
  Field,
  Feedback,
  Table,
  LinkButton,
  Card,
} from "../../packages/ui";
import { DocumentReader } from "../../packages/ui/document-reader";
import { DocumentDetail } from "../../packages/ui/order-tools";
import type { Document } from "../../packages/contracts";
import { TemplateEditor } from "./template-editor";

type Selection =
  { kind: "bank" | "set" | "template"; id: string } | { kind: "clients" };
export function DocumentsWorkspace({
  core,
  bankId,
}: {
  core: Core;
  bankId?: string;
}) {
  const d = core.data!;
  useEffect(() => {
    const timer = setInterval(() => {
      if (!core.busy) void core.refresh();
    }, 10000);
    return () => clearInterval(timer);
  }, [core]);

  const [selection, setSelection] = useState<Selection>({
    kind: "bank",
    id: bankId || d.banks[0]?.id || "",
  });
  const [folder, setFolder] = useState<BankDocumentSet | null>(null),
    [editing, setEditing] = useState<BankTemplate | null>(null),
    [doc, setDoc] = useState<Document | null>(null);
  const template =
    selection.kind === "template"
      ? d.bankTemplates.find((t) => t.id === selection.id)
      : undefined;
  const selectedSet =
    selection.kind === "set"
      ? d.documentSets.find((f) => f.id === selection.id)
      : template
        ? d.documentSets.find((f) => f.id === template.setId)
        : undefined;
  const bank = d.banks.find(
    (b) =>
      b.id === (selection.kind === "bank" ? selection.id : selectedSet?.bankId),
  );
  const folders = d.documentSets.filter((f) => f.bankId === bank?.id);
  const templates = d.bankTemplates.filter(
    (t) =>
      t.bankId === bank?.id && (!selectedSet || t.setId === selectedSet.id),
  );
  const newTemplate = () =>
    setEditing({
      id: "",
      bankId: bank!.id,
      setId: selectedSet?.id || folders[0]?.id,
      title: "",
      body: "Заявитель: {{Организация}}\n\nАдрес торговой точки: {{Адрес точки}}.\nКонтактное лицо: {{Контактное лицо}}.\n\nОстальной текст документа доступен только для чтения.",
      active: true,
      version: 0,
    });
  return (
    <div className="document-workspace">
      <aside className="document-tree" aria-label="Папки документов">
        <div className="document-tree-title">
          <Files size={18} />
          <strong>Библиотека документов</strong>
        </div>
        {!bankId && (
          <button
            className={
              "tree-item " + (selection.kind === "clients" ? "selected" : "")
            }
            onClick={() => setSelection({ kind: "clients" })}
          >
            <FileText size={17} />
            Документы клиентов{" "}
            <span>
              {d.documents.filter((x) => x.status === "На проверке").length ||
                ""}
            </span>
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
                  className={
                    "tree-label " +
                    (selection.kind === "bank" && selection.id === b.id
                      ? "selected"
                      : "")
                  }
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
                          className={
                            "tree-label " +
                            (selectedSet?.id === f.id ? "selected" : "")
                          }
                          onClick={() =>
                            setSelection({ kind: "set", id: f.id })
                          }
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
                              className={
                                "tree-item " +
                                (template?.id === t.id ? "selected" : "")
                              }
                              onClick={() =>
                                setSelection({ kind: "template", id: t.id })
                              }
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
        <a className="btn secondary" href="/admin#banks">
          Управление банками
        </a>
      </aside>
      <section className="document-workspace-main">
        <Feedback core={core} />
        {selection.kind === "clients" ? (
          <>
            <div className="row between wrap">
              <h2>Документы клиентов</h2>
              <Badge>
                {d.documents.filter((x) => x.status === "На проверке").length}{" "}
                на проверке
              </Badge>
            </div>
            <p className="small muted">
              Обновление каждые 10 секунд. Показаны сохранённые действия, а не
              присутствие клиента онлайн.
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
                    <span className="small muted">
                      {" "}
                      · {x.form?.bank.name || "—"}
                    </span>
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
                      body={
                        x.form.generated +
                        (x.form.signedAt
                          ? "\n\nДЕМО-ПОДПИСЬ: " +
                            (x.form.signatureId || x.form.signer) +
                            " · " +
                            x.form.signedAt
                          : "")
                      }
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
            <div className="small muted">
              {bank.name}
              {selectedSet ? " / " + selectedSet.name : ""}
              {template ? " / " + template.title : ""}
            </div>
            <div className="row between wrap">
              <h2>{template?.title || selectedSet?.name || bank.name}</h2>
              <div className="row wrap">
                {template ? (
                  <>
                    <Button
                      variant="secondary"
                      onClick={() => setEditing({ ...template })}
                    >
                      Импорт DOCX / настроить поля
                    </Button>
                    <WordExport body={template.body} name={template.title} />
                  </>
                ) : (
                  <>
                    <Button
                      variant="secondary"
                      onClick={() =>
                        setFolder({
                          id: "",
                          bankId: bank.id,
                          name: "",
                          active: true,
                          version: 0,
                        })
                      }
                    >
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
                  <Button
                    variant="secondary"
                    onClick={() => setFolder({ ...selectedSet })}
                  >
                    Настройки комплекта
                  </Button>
                )}
              </div>
            </div>
            <div className="banner-note">
              Комплекты этого банка выдаются клиенту только после подтверждения
              оплаты. Редактируемые поля помечены в шаблоне; основной текст
              клиент изменить не может.
            </div>
            {template ? (
              <>
                <div className="row wrap">
                  <Badge>{template.active ? "Активен" : "Отключён"}</Badge>
                  <span className="small muted">
                    Версия {template.version} · Поля клиента:{" "}
                    {manualFields(template.body).join(", ")}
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
                          {
                            d.bankTemplates.filter((t) => t.setId === f.id)
                              .length
                          }{" "}
                          документов ·{" "}
                          {f.active ? "Выдаётся после оплаты" : "Скрыт"}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                <Card title="Документы комплекта">
                  <Table
                    columns={[
                      "Название",
                      "Поля для заполнения",
                      "Статус",
                      "Импорт / экспорт",
                    ]}
                    rows={templates.map((t) => [
                      <LinkButton
                        key="title"
                        onClick={() =>
                          setSelection({ kind: "template", id: t.id })
                        }
                      >
                        {t.title}
                      </LinkButton>,
                      manualFields(t.body).join(", "),
                      <Badge key="status">
                        {t.active ? "Активен" : "Отключён"}
                      </Badge>,
                      <div key="files" className="row wrap">
                        <Button
                          variant="secondary"
                          onClick={() => setEditing({ ...t })}
                        >
                          Импорт DOCX
                        </Button>
                        <WordExport body={t.body} name={t.title} />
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
      {editing && (
        <TemplateEditor
          initial={editing}
          core={core}
          onClose={() => setEditing(null)}
        />
      )}
      {folder && (
        <Modal
          title={folder.id ? "Настройки комплекта" : "Новый комплект"}
          onClose={() => setFolder(null)}
        >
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
                onChange={(e) =>
                  setFolder({ ...folder, active: e.target.checked })
                }
              />
              Выдавать после оплаты новых заказов
            </label>
            <Button disabled={core.busy} type="submit">
              Сохранить комплект
            </Button>
          </form>
        </Modal>
      )}
      {doc && (
        <DocumentDetail
          doc={doc}
          core={core}
          admin
          onClose={() => setDoc(null)}
        />
      )}
    </div>
  );
}
