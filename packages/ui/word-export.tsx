"use client";
import { useState } from "react";
import { makeDocx, docxMime } from "../documents/word";
import { fillLayout } from "../documents/layout";
import { Button } from "./index";
export function WordExport({
  body,
  name,
  label = "Экспорт DOCX",
  docxUrl,
  layout,
  values,
  appendix = "",
}: {
  body: string;
  name: string;
  label?: string;
  docxUrl?: string;
  layout?: Uint8Array;
  values?: Record<string, string>;
  appendix?: string;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <>
      <Button
        variant="secondary"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            let original = layout;
            if (!original && docxUrl) {
              const r = await fetch(
                docxUrl + "?role=" + (location.pathname.startsWith("/admin") ? "admin" : "customer"),
              );
              if (!r.ok) throw new Error("Не удалось получить шаблон Word");
              original = new Uint8Array(await r.arrayBuffer());
            }
            const bytes = original ? (values ? fillLayout(original, values, appendix) : original) : makeDocx(body);
            const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: docxMime })),
              link = document.createElement("a");
            link.href = url;
            link.download = name.replace(/[^\p{L}\p{N}_.-]+/gu, "_").slice(0, 120) + ".docx";
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          } catch (e) {
            setError(e instanceof Error ? e.message : "Не удалось выгрузить DOCX");
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Подготовка…" : label}
      </Button>
      {error && <small role="alert">{error}</small>}
    </>
  );
}
