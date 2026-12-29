import { zipSync, strToU8 } from "fflate";
export const docxMime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const xml = (s: string) =>
  s
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/gu, "")
    .replace(/&/gu, "&amp;")
    .replace(/</gu, "&lt;")
    .replace(/>/gu, "&gt;")
    .replace(/"/gu, "&quot;")
    .replace(/'/gu, "&apos;");
// A genuine, minimal OOXML package: no HTML masquerading as a .doc file.
export function makeDocx(body: string): Uint8Array {
  const paragraphs = body
    .replace(/\r\n?/gu, "\n")
    .split("\n")
    .map(
      (line) =>
        '<w:p><w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="24"/></w:rPr>' +
        line
          .split("\t")
          .map((part, i) => (i ? "<w:tab/>" : "") + '<w:t xml:space="preserve">' + xml(part) + "</w:t>")
          .join("") +
        "</w:r></w:p>",
    )
    .join("");
  return zipSync(
    {
      "[Content_Types].xml": strToU8(
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
      ),
      "_rels/.rels": strToU8(
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
      ),
      "word/document.xml": strToU8(
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
          paragraphs +
          '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>',
      ),
    },
    { level: 6 },
  );
}
export function markTemplateField(body: string, start: number, end: number, label: string): string {
  const name = label.trim();
  if (!name || name.length > 80 || /[{}\r\n]/u.test(name))
    throw new Error("Введите название поля без фигурных скобок, до 80 символов");
  if (start < 0 || end > body.length || start >= end)
    throw new Error("Сначала выделите текст, который нужно заменить полем");
  // Never insert a new field inside an existing token.
  for (const m of body.matchAll(/\{\{[^{}\r\n]{1,80}\}\}/gu)) {
    if (start < m.index! + m[0].length && end > m.index!) throw new Error("Выберите фрагмент вне существующего поля");
  }
  return body.slice(0, start) + "{{" + name + "}}" + body.slice(end);
}
