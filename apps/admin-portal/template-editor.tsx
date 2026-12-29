"use client";
import { useState, useRef } from "react";
import { upload, type Core } from "../../packages/api-client";
import type { BankTemplate } from "../../packages/contracts/banking";
import { manualFields } from "../../packages/contracts/banking";
import { layoutText, markLayout } from "../../packages/documents/layout";
import { docxMime, markTemplateField } from "../../packages/documents/word";
import { Modal, Field, Button, Feedback } from "../../packages/ui";
import { WordExport } from "../../packages/ui/word-export";
import { importTemplate } from "./import-template";
export function TemplateEditor({ initial, core, onClose }: { initial: BankTemplate; core: Core; onClose: () => void }) {
  const [template, setTemplate] = useState(initial),
    [loading, setLoading] = useState(false),
    [error, setError] = useState("");
  const [range, setRange] = useState({ start: 0, end: 0 }),
    [fieldName, setFieldName] = useState(""),
    [imported, setImported] = useState("");
  const [layout, setLayout] = useState<Uint8Array | null>(null);
  const text = useRef<HTMLTextAreaElement>(null);
  const folders = core.data?.documentSets.filter((f) => f.bankId === template.bankId) || [];
  const fields = manualFields(template.body);
  return (
    <Modal title={template.id ? "Импорт и поля документа" : "Новый шаблон"} onClose={onClose} wide>
      <Feedback core={core} />
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          setLoading(true);
          try {
            const docxUrl = layout
              ? (await upload(new File([new Uint8Array(layout)], "template.docx", { type: docxMime }))).url
              : template.docxUrl;
            if (await core.mutate({ type: "saveTemplate", template: { ...template, docxUrl } })) onClose();
          } catch (err) {
            setError(err instanceof Error ? err.message : "Ошибка сохранения");
          } finally {
            setLoading(false);
          }
        }}
      >
        <div className="banner-note">
          Импортируйте готовый Word-документ, выделите в тексте фрагменты для замены и задайте названия полей. Клиент
          заполнит их по одному. Одинаковое поле заполняется один раз и подставляется во все места. Изменения действуют
          только для будущих заявок.
        </div>
        <div className="form-grid">
          <Field label="Название документа">
            <input
              required
              maxLength={200}
              value={template.title}
              onChange={(e) => setTemplate({ ...template, title: e.target.value })}
            />
          </Field>
          <Field label="Комплект">
            <select
              required
              value={template.setId || ""}
              onChange={(e) => setTemplate({ ...template, setId: e.target.value })}
            >
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Назначение документа">
          <select
            value={template.purpose || "bank"}
            onChange={(e) =>
              setTemplate({ ...template, purpose: e.target.value === "questionnaire" ? "questionnaire" : "bank" })
            }
          >
            <option value="questionnaire">Анкета — заполнение и отправка</option>
            <option value="bank">Банковский документ — с подтверждением ознакомления</option>
          </select>
        </Field>
        <div className="row between wrap">
          <Field label="Импорт готового DOCX / TXT">
            <input
              type="file"
              accept=".txt,.docx"
              disabled={loading}
              onChange={async (e) => {
                const input = e.currentTarget,
                  file = input.files?.[0];
                if (!file) return;
                setLoading(true);
                setError("");
                try {
                  if (file.size > 2_000_000) throw new Error("Максимальный размер файла — 2 МБ");
                  const bytes = /\.docx$/i.test(file.name) ? new Uint8Array(await file.arrayBuffer()) : null;
                  const body = bytes ? layoutText(bytes) : await importTemplate(file);
                  if (!body.trim()) throw new Error("В документе нет доступного текста");
                  if (body.length > 30000) throw new Error("Текст превышает 30 000 символов");
                  setLayout(bytes);
                  setTemplate((t) => ({
                    ...t,
                    docxUrl: undefined,
                    body,
                    title: t.title || file.name.replace(/\.(txt|docx)$/iu, ""),
                  }));
                  setImported(file.name);
                  setRange({ start: 0, end: 0 });
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Ошибка импорта");
                } finally {
                  setLoading(false);
                  input.value = "";
                }
              }}
            />
          </Field>
          <WordExport
            body={template.body}
            name={template.title || "Шаблон"}
            docxUrl={template.docxUrl}
            layout={layout || undefined}
          />
        </div>
        <p className="small muted">
          До 2 МБ. При импорте DOCX сохраняются оригинальные стили, таблицы, изображения и колонтитулы. Поле можно
          выделить внутри одного абзаца. Внешние связи и активные компоненты запрещены.
        </p>
        {imported && (
          <div role="status" className="notice success">
            Импортирован: {imported}. Проверьте текст и отметьте поля ниже.
          </div>
        )}
        {error && (
          <p role="alert" className="notice">
            {error}
          </p>
        )}
        <Field label="Текст документа — выделите фрагмент для замены">
          <textarea
            ref={text}
            rows={14}
            required
            maxLength={30000}
            readOnly={!!layout || !!template.docxUrl}
            value={template.body}
            onChange={(e) => setTemplate({ ...template, body: e.target.value })}
            onSelect={(e) => setRange({ start: e.currentTarget.selectionStart, end: e.currentTarget.selectionEnd })}
          />
        </Field>
        <div className="document-field-builder">
          <Field label="Название заполняемого поля">
            <input
              maxLength={80}
              value={fieldName}
              placeholder="Например: Адрес торговой точки"
              onChange={(e) => setFieldName(e.target.value)}
            />
          </Field>
          <Button
            variant="secondary"
            disabled={!fieldName.trim() || range.start === range.end}
            onClick={async () => {
              try {
                const body = markTemplateField(template.body, range.start, range.end, fieldName);
                if (body.length > 30000) throw new Error("Текст превышает 30 000 символов");
                if (layout || template.docxUrl) {
                  const original =
                    layout ?? new Uint8Array(await (await fetch(template.docxUrl + "?role=admin")).arrayBuffer());
                  const updated = markLayout(original, range.start, range.end, "{{" + fieldName.trim() + "}}");
                  setLayout(updated);
                }
                setTemplate({ ...template, body });
                setError("");
                setFieldName("");
                setRange({ start: 0, end: 0 });
                text.current?.focus();
              } catch (err) {
                setError(err instanceof Error ? err.message : "Не удалось добавить поле");
              }
            }}
          >
            Заменить выделение полем
          </Button>
        </div>
        <p className="small muted">
          Автополя: {"{{Организация}}, {{Город}}, {{Email}}, {{Заказ}}, {{Банк}}"}. Их клиент повторно не вводит.
        </p>
        <strong>Порядок шагов клиента</strong>
        {fields.length ? (
          <ol className="document-field-order">
            {fields.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ol>
        ) : (
          <p className="muted">Выделите фрагмент текста и создайте хотя бы одно поле.</p>
        )}
        <label className="check-row">
          <input
            type="checkbox"
            checked={template.active}
            onChange={(e) => setTemplate({ ...template, active: e.target.checked })}
          />
          Включить в новые заявки
        </label>
        <div className="form-actions">
          <Button type="submit" disabled={core.busy || loading}>
            Сохранить шаблон
          </Button>
        </div>
      </form>
    </Modal>
  );
}
