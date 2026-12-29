"use client";
import { Fragment } from "react";
export function DocumentReader({
  title,
  body,
  values = {},
  literal = false,
}: {
  title: string;
  body: string;
  values?: Record<string, string>;
  literal?: boolean;
}) {
  const parts = literal ? [body] : body.split(/(\{\{[^{}\r\n]{1,80}\}\})/gu);
  return (
    <article className="document-paper" aria-label={"Текст документа: " + title}>
      {!literal && <h3>{title}</h3>}
      <div className="document-prose">
        {parts.map((part, i) => {
          if (literal || !part.startsWith("{{")) return <Fragment key={i}>{part}</Fragment>;
          const label = part.slice(2, -2).trim(),
            value = values[label];
          return value ? (
            <span className="document-value" key={i}>
              {value}
            </span>
          ) : (
            <mark className="document-blank" key={i} title={"Заполняемое поле: " + label}>
              [{label}]
            </mark>
          );
        })}
      </div>
    </article>
  );
}
