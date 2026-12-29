import { layoutText } from "../../packages/documents/layout";

export async function importTemplate(file: File): Promise<string> {
  if (file.size > 2_000_000) throw new Error("Максимальный размер файла — 2 МБ");
  if (/\.txt$/iu.test(file.name)) return file.text();
  if (!/\.docx$/iu.test(file.name)) throw new Error("Загрузите файл TXT или DOCX");
  return layoutText(new Uint8Array(await file.arrayBuffer()));
}
