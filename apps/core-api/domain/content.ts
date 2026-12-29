import sanitize from "sanitize-html";

const allowedTags = [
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
];
export function sanitizeHtml(html: string) {
  return sanitize(html, {
    allowedTags,
    allowedAttributes: { img: ["src", "alt"], a: ["href", "rel"] },
    allowedSchemes: ["https"],
    allowProtocolRelative: false,
    nonTextTags: ["script", "style", "iframe", "object", "svg", "math", "textarea", "option"],
    transformTags: {
      img: (_tag, attributes): sanitize.Tag => ({
        tagName: "img",
        attribs: /^\/api\/media\/[a-f0-9-]+$/.test(attributes.src ?? "")
          ? { src: attributes.src, alt: "Иллюстрация" }
          : {},
      }),
      a: (_tag, attributes): sanitize.Tag => {
        const href = attributes.href ?? "";
        return {
          tagName: "a",
          attribs: /^(https:\/\/|\/(?![\/\\])|#)/.test(href) ? { href, rel: "noopener noreferrer" } : {},
        };
      },
    },
    exclusiveFilter: (frame) => frame.tag === "img" && !frame.attribs.src,
  });
}
