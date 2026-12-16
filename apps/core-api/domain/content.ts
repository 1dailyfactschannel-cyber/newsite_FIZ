// Canonical rich text allowlist. No scripts, inline event handlers, or arbitrary URLs.
const allowed = new Set([
  "p",
  "h2",
  "h3",
  "h4",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "ul",
  "ol",
  "li",
  "blockquote",
  "pre",
  "code",
  "br",
  "hr",
  "img",
  "a",
  "div",
  "span",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
]);
const esc = (x: string) =>
  x
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
export function sanitizeHtml(html: string) {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(
      /<(script|style|iframe|object|svg|math)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
      "",
    )
    .replace(/<[^>]*>/g, (tag) => {
      const m = tag.match(/^<(\/?)([a-zA-Z0-9]+)([\s\S]*?)>$/);
      if (!m) return "";
      const [, close, raw, attrs] = m;
      const name = raw.toLowerCase();
      if (!allowed.has(name)) return "";
      if (close) return "</" + name + ">";
      let result = "<" + name;
      if (name === "img") {
        const src = attrs.match(/\bsrc\s*=\s*["']([^"']+)["']/i)?.[1];
        if (!src || !/^\/api\/media\/[a-f0-9-]+$/.test(src)) return "";
        result += ' src="' + esc(src) + '" alt="Иллюстрация"';
      }
      if (name === "a") {
        const href = attrs.match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1];
        if (href && /^(https:\/\/|\/(?!\/)|#)/.test(href))
          result += ' href="' + esc(href) + '" rel="noopener noreferrer"';
      }
      return result + ">";
    });
}
