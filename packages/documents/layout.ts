import { unzipSync, zipSync, strFromU8, strToU8 } from "fflate";
const part = /^word\/(document|header\d*|footer\d*)\.xml$/;
const paragraph = /<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g;
const segments = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:(tab|br|cr)\b[^>]*\/>/g;
const decode = (s: string) =>
  s.replace(/&(#x[\da-f]+|#\d+|lt|gt|quot|apos|amp);/gi, (_, v: string) =>
    v[0] === "#"
      ? String.fromCodePoint(v[1] === "x" ? parseInt(v.slice(2), 16) : Number(v.slice(1)))
      : ({ lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" }[v] ?? ""),
  );
const escape = (s: string) =>
  s
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
function filesFor(bytes: Uint8Array) {
  if (bytes.length > 2_000_000) throw new Error("DOCX превышает 2 МБ");
  let total = 0;
  const seen = new Set<string>();
  const files = unzipSync(bytes, {
    filter: (e) => {
      if (
        seen.has(e.name) ||
        seen.size >= 300 ||
        e.name.includes("\\") ||
        e.name.includes("..") ||
        e.name.startsWith("/") ||
        /vbaProject|activeX|embeddings|\.bin$/i.test(e.name)
      )
        throw new Error("DOCX содержит неподдерживаемые активные компоненты");
      seen.add(e.name);
      total += e.originalSize;
      if (total > 12_000_000) throw new Error("Содержимое DOCX превышает допустимый размер");
      return true;
    },
  });
  if (Object.values(files).reduce((sum, bytes) => sum + bytes.byteLength, 0) > 12_000_000)
    throw new Error("Содержимое DOCX превышает допустимый размер");
  if (!files["word/document.xml"] || !files["[Content_Types].xml"]) throw new Error("Проверьте формат DOCX");
  for (const [name, bytes] of Object.entries(files))
    if (/\.(xml|rels)$/.test(name)) {
      const source = strFromU8(bytes);
      if (
        /<!DOCTYPE|<!ENTITY/i.test(source) ||
        (/\.rels$/.test(name) && /TargetMode\s*=\s*["']External["']/i.test(source))
      )
        throw new Error("DOCX содержит внешние связи или недопустимый XML");
    }
  return files;
}
function parts(files: Record<string, Uint8Array>) {
  return Object.keys(files)
    .filter((name) => part.test(name))
    .sort((a, b) => (a === "word/document.xml" ? -1 : b === "word/document.xml" ? 1 : a.localeCompare(b)));
}
function visible(p: string) {
  return [...p.matchAll(segments)]
    .map((m) => (m[1] !== undefined ? decode(m[1]) : m[2] === "tab" ? "\t" : "\n"))
    .join("");
}
export function layoutText(bytes: Uint8Array) {
  const files = filesFor(bytes);
  return parts(files)
    .flatMap((name) => [...strFromU8(files[name]).matchAll(paragraph)].map((m) => visible(m[0])))
    .join("\n");
}
function replaceRange(p: string, start: number, end: number, value: string) {
  const nodes = [...p.matchAll(segments)];
  let offset = 0,
    inserted = false;
  const edits: { from: number; to: number; text: string }[] = [];
  for (const n of nodes) {
    const text = n[1] !== undefined ? decode(n[1]) : n[2] === "tab" ? "\t" : "\n",
      a = offset,
      b = a + text.length;
    offset = b;
    if (start >= b || end <= a) continue;
    if (n[1] === undefined) throw new Error("Поле не может пересекать перенос строки или табуляцию");
    const prefix = text.slice(0, Math.max(0, start - a)),
      suffix = text.slice(Math.max(0, end - a)),
      replacement = prefix + (inserted ? "" : value) + suffix;
    inserted = true;
    const open = n[0].indexOf(">") + 1;
    const tag = n[0]
      .slice(0, open)
      .replace(/\s+xml:space=["'][^"']*["']/g, "")
      .replace(/>$/, ' xml:space="preserve">');
    edits.push({ from: n.index!, to: n.index! + n[0].length, text: tag + escape(replacement) + "</w:t>" });
  }
  if (!inserted) throw new Error("Не удалось сопоставить выделение с текстом Word");
  for (const edit of edits.reverse()) p = p.slice(0, edit.from) + edit.text + p.slice(edit.to);
  return p;
}
export function markLayout(bytes: Uint8Array, start: number, end: number, token: string) {
  const files = filesFor(bytes);
  let offset = 0,
    done = false;
  for (const name of parts(files)) {
    const xml = strFromU8(files[name]).replace(paragraph, (p) => {
      const text = visible(p),
        a = offset;
      offset += text.length + 1;
      if (start >= a && start < a + text.length) {
        if (end > a + text.length) throw new Error("Выберите фрагмент внутри одного абзаца Word");
        done = true;
        return replaceRange(p, start - a, end - a, token);
      }
      return p;
    });
    files[name] = strToU8(xml);
  }
  if (!done) throw new Error("Не удалось сопоставить выделение с Word");
  return zipSync(files, { level: 6 });
}
export function fillLayout(bytes: Uint8Array, values: Record<string, string>, appendix = "") {
  const files = filesFor(bytes);
  for (const name of parts(files)) {
    let xml = strFromU8(files[name]).replace(paragraph, (p) => {
      const tokens = [...visible(p).matchAll(/\{\{([^{}\r\n]{1,80})\}\}/gu)];
      for (const t of tokens.reverse())
        p = replaceRange(p, t.index!, t.index! + t[0].length, values[t[1].trim()] ?? "");
      return p;
    });
    if (name === "word/document.xml" && appendix) {
      const tail = appendix
        .split("\n")
        .filter(Boolean)
        .map((t) => '<w:p><w:r><w:t xml:space="preserve">' + escape(t) + "</w:t></w:r></w:p>")
        .join("");
      const mark = xml.lastIndexOf("<w:sectPr");
      const pos = mark >= 0 ? mark : xml.lastIndexOf("</w:body>");
      if (pos < 0) throw new Error("Не удалось сохранить подтверждение");
      xml = xml.slice(0, pos) + tail + xml.slice(pos);
    }
    files[name] = strToU8(xml);
  }
  return zipSync(files, { level: 6 });
}
