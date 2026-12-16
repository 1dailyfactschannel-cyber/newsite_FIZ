import { unzipSync } from "fflate";
export async function importTemplate(file: File): Promise<string> {
  if (file.size > 2_000_000) throw new Error("Максимальный размер файла — 2 МБ");
  if (/\.txt$/iu.test(file.name)) return file.text();
  if (!/\.docx$/iu.test(file.name)) throw new Error("Загрузите файл TXT или DOCX");
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()), { filter: e => e.name === "word/document.xml" && e.originalSize < 2_000_000 });
  const bytes = files["word/document.xml"];
  if (!bytes) throw new Error("В DOCX нет доступного текста");
  const text = new TextDecoder().decode(bytes);
  if (/<!DOCTYPE/iu.test(text)) throw new Error("Недопустимый формат XML");
  const doc = new DOMParser().parseFromString(text, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("Не удалось прочитать DOCX");
  const readNode = (node: Node): string => {
    if (node instanceof Element) {
      if (node.localName === "t") return node.textContent || "";
      if (node.localName === "tab") return "\t";
      if (node.localName === "br" || node.localName === "cr") return "\n";
      if (node.localName === "p") return "";
    }
    return Array.from(node.childNodes, readNode).join("");
  };
  return Array.from(doc.getElementsByTagNameNS("*", "p"), p => Array.from(p.childNodes, readNode).join("")).join("\n");
}
