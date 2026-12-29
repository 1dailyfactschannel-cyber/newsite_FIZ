"use client";
import { useState } from "react";
import { upload, type Core } from "../api-client";
import type { Order, Document } from "../contracts";
import { Button, Card } from "./index";
import { InvoiceSummary } from "./invoice-summary";
import { finalDocumentIssue } from "../contracts/crm-view";
import { LifecycleEditor } from "./service-lifecycle";
import { serviceRevision } from "../contracts/lifecycle";
const kinds = {
  receipt: "Чек об оплате",
  contract: "Договор",
  agreement: "Соглашение",
  service: "Документ об оказании услуг",
  other: "Другой документ",
} as const;
export function OrderFinanceEditor({
  order,
  core,
  serviceDates = true,
  finalDocuments = true,
  invoiceAction = true,
}: {
  order: Order;
  core: Core;
  serviceDates?: boolean;
  finalDocuments?: boolean;
  invoiceAction?: boolean;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [kind, setKind] = useState<NonNullable<Document["finalFile"]>["kind"]>("receipt");
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const issue = core.data ? finalDocumentIssue(core.data, order, kind) : "Данные недоступны";
  return (
    <>
      <InvoiceSummary order={order} core={core} admin readOnly={!invoiceAction} />
      {serviceDates && (
        <LifecycleEditor key={order.id + ":" + serviceRevision(order)} order={order} core={core} showFiscal={false} />
      )}
      {finalDocuments && (
        <Card title="Выдать итоговый документ">
          {issue && (
            <p className="small muted" role="status">
              {issue}
            </p>
          )}
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!file || issue) return;
              setBusy(true);
              setStatus("");
              try {
                const { url } = await upload(file);
                if (
                  await core.mutate({
                    type: "publishFinalDocument",
                    orderId: order.id,
                    title: title.trim() || kinds[kind],
                    file: { url, name: file.name, kind },
                  })
                ) {
                  setStatus("Документ выдан");
                  setFile(null);
                  setTitle("");
                }
              } catch (e) {
                setStatus(e instanceof Error ? e.message : "Ошибка загрузки");
              } finally {
                setBusy(false);
              }
            }}
          >
            <label>
              Тип
              <select
                value={kind}
                onChange={(e) => {
                  const value = e.target.value;
                  if (Object.hasOwn(kinds, value)) setKind(value as keyof typeof kinds);
                }}
              >
                {Object.entries(kinds).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Название
              <input
                maxLength={200}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={kinds[kind]}
              />
            </label>
            <input
              aria-label="Итоговый файл"
              key={file ? "selected" : status}
              type="file"
              accept="application/pdf,.docx,image/png,image/jpeg"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            <Button type="submit" disabled={busy || core.busy || !file || !!issue}>
              Выдать клиенту
            </Button>
            {status && <p role="status">{status}</p>}
          </form>
        </Card>
      )}
    </>
  );
}
