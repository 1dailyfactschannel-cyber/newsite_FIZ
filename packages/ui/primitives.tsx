"use client";
import { Check, Search, X } from "lucide-react";
import { type ReactNode } from "react";
import { Empty } from "./feedback";
import type { IconName } from "./icons";
import { Icon } from "./icons";
export function Badge({ children }: { children: ReactNode }) {
  const t = String(children);
  // Specific negative and partial statuses precede substring-based positive ones.
  let color = "gray";
  if (/отмен[её]н|нет связи|приостановлен|просрочен|отклон[её]н|возврат|ошибк|ист[её]к/i.test(t)) color = "red";
  else if (/частично|не оплачено|ожида|проверке|документы|на доработке|перерыв/i.test(t)) color = "amber";
  else if (
    /оплачено|принят|аккредитован|в сети|заверш[её]н|готов[ао]|опубликовано|закрыт[ао]|одобрено|^активен$|^активна$/i.test(
      t,
    ) &&
    !/^не /i.test(t)
  )
    color = "green";
  else if (/новая|в работе|диагностика|комплектация|подключение|в пути/i.test(t)) color = "blue";
  return (
    <span className={"badge " + color}>
      <i aria-hidden="true" />
      {children}
    </span>
  );
}

export function Stat({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: IconName;
}) {
  return (
    <section className="stat">
      <div className="stat-top">
        <span>{label}</span>
        <div className="icon-tile">
          <Icon name={icon} size={19} />
        </div>
      </div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </section>
  );
}

export function Card({
  title,
  extra,
  children,
  className = "",
}: {
  title?: string;
  extra?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={"card " + className}>
      {title && (
        <div className="card-header">
          <h2>{title}</h2>
          {extra}
        </div>
      )}
      {children}
    </section>
  );
}

export function Button({
  children,
  onClick,
  variant = "primary",
  disabled = false,
  type = "button",
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={"btn " + variant}>
      {children}
    </button>
  );
}

export function SearchBox({
  value,
  onChange,
  placeholder = "Поиск…",
}: {
  value: string;
  onChange: (s: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="searchbox">
      <Search size={17} />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button className="icon-btn" aria-label="Очистить" type="button" onClick={() => onChange("")}>
          <X size={15} />
        </button>
      )}
    </div>
  );
}

export function Modal({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section
        className={"modal " + (wide ? "wide" : "")}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-title">
          <h2>{title}</h2>
          <button className="icon-btn" aria-label="Закрыть" onClick={onClose}>
            <X />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </section>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function Table({ columns, rows }: { columns: string[]; rows: ReactNode[][] }) {
  if (!rows.length) return <Empty />;
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((v, j) => (
                <td key={j}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function LinkButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" className="text-button" onClick={onClick}>
      {children}
    </button>
  );
}

export function Timeline({ history }: { history: string }) {
  let log: { text: string; at: string }[] = [];
  try {
    log = JSON.parse(history);
  } catch {}
  return (
    <div className="timeline">
      {[...log].reverse().map((h, i) => (
        <div key={i}>
          <span />
          <div>
            <strong>{h.text}</strong>
            <small>{new Date(h.at).toLocaleString("ru-RU")}</small>
          </div>
        </div>
      ))}
    </div>
  );
}

export function Progress({ stages, current }: { stages: readonly string[]; current: string }) {
  const idx = stages.indexOf(current);
  return (
    <div className="progress-list">
      {stages.map((s, i) => (
        <div key={s} className={i < idx ? "done" : i === idx ? "current" : ""}>
          <span>{i < idx ? <Check size={13} /> : i + 1}</span>
          <strong>{s}</strong>
        </div>
      ))}
    </div>
  );
}
