"use client";
import { makeDocx, docxMime } from "../documents/word";
import { Button } from "./index";
export function WordExport({ body, name, label = "Экспорт DOCX" }: { body: string; name: string; label?: string }) {
  return <Button variant="secondary" onClick={() => {
    const bytes = makeDocx(body);
    const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: docxMime }));
    const link = document.createElement("a");
    link.href = url; link.download = name.replace(/[^\p{L}\p{N}_.-]+/gu, "_").slice(0, 120) + ".docx";
    document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }}>{label}</Button>;
}
