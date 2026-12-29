"use client";
import { PasswordPanel } from "./password";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { PageLink, Switcher, SignInLink } from "./navigation";
export { PageLink, Switcher } from "./navigation";
import {
  Activity,
  ArrowUpRight,
  Box,
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Cloud,
  FileText,
  Headphones,
  LayoutDashboard,
  LifeBuoy,
  Menu,
  Newspaper,
  Package,
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Users,
  Wallet,
  Wrench,
  X,
  BookOpen,
  CreditCard,
  History,
  Bell,
  PanelLeftClose,
  Plus,
  RefreshCw,
  Monitor,
  Store,
  Globe,
} from "lucide-react";
import type { Core } from "../api-client";
export const icons = {
  Activity,
  Box,
  Building2,
  ClipboardList,
  Cloud,
  FileText,
  Headphones,
  LayoutDashboard,
  LifeBuoy,
  Newspaper,
  Package,
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Users,
  Wallet,
  Wrench,
  BookOpen,
  CreditCard,
  History,
  Bell,
  Monitor,
  Store,
  Globe,
};
export type IconName = keyof typeof icons;
export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const Component = icons[name];
  return <Component size={size} strokeWidth={1.8} />;
}
export function Brand({ light = false }: { light?: boolean }) {
  return (
    <PageLink href="/" className={"brand " + (light ? "brand-light" : "")}>
      <span className="brand-mark">
        <span />
        <span />
        <span />
      </span>
      <span>
        POS<span className="brand-accent">CORE</span>
        <small>Платформа бизнеса</small>
      </span>
    </PageLink>
  );
}
export type NavGroup = {
  label: string;
  items: { id: string; label: string; icon: IconName; count?: number }[];
};
function AccountMenu({
  items,
  page,
  onPage,
}: {
  items: NavGroup["items"];
  page: string;
  onPage: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(e: PointerEvent) {
      if (e.target instanceof Node && !root.current?.contains(e.target))
        setOpen(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div className="account-menu" ref={root}>
      <button
        ref={trigger}
        type="button"
        className="avatar mini account-trigger"
        aria-label="Меню профиля"
        aria-expanded={open}
        title="Профиль и настройки"
        onClick={() => setOpen((v) => !v)}
      >
        ПК
      </button>
      {open && (
        <div className="account-dropdown" aria-label="Профиль и настройки">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={page === item.id ? "page" : undefined}
              onClick={() => {
                setOpen(false);
                onPage(item.id);
                trigger.current?.focus();
              }}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
export function Shell({
  active,
  nav,
  page,
  onPage,
  title,
  subtitle,
  children,
  core,
  actions,
  identity,
  notificationCount,
  notificationPage,
  accountItems,
  recordLayout = false,
  compactHeader = false,
  sidebarFooter,
  subnav,
  secondMenu,
  topSearch,
  selectedPage,
}: {
  active: string;
  nav: NavGroup[];
  page: string;
  onPage: (s: string) => void;
  title: string;
  subtitle: string;
  children: ReactNode;
  core: Core;
  actions?: ReactNode;
  identity: string;
  notificationCount?: number;
  notificationPage?: string;
  accountItems?: NavGroup["items"];
  recordLayout?: boolean;
  compactHeader?: boolean;
  sidebarFooter?: ReactNode;
  subnav?: ReactNode;
  secondMenu?: ReactNode;
  topSearch?: ReactNode;
  selectedPage?: string;
}) {
  const [collapsed, setCollapsed] = useState(false),
    [mobile, setMobile] = useState(false);
  const item = [...nav.flatMap((g) => g.items), ...(accountItems ?? [])].find(
    (x) => x.id === page,
  );
  return (
    <>
      <Switcher active={active} />
      <div className={"shell " + (collapsed ? "collapsed" : "")}>
        <aside className={"sidebar " + (mobile ? "mobile-open" : "")}>
          <div className="sidebar-brand">
            <Brand light />
            <button
              className="icon-btn dark desktop-only"
              aria-label="Свернуть меню"
              onClick={() => setCollapsed(!collapsed)}
            >
              <PanelLeftClose size={18} />
            </button>
            <button
              className="icon-btn dark mobile-only"
              aria-label="Закрыть"
              onClick={() => setMobile(false)}
            >
              <X />
            </button>
          </div>
          <div className="workspace-label">{identity}</div>
          <nav>
            {nav.map((g) => (
              <div key={g.label} className="nav-section">
                <div className="nav-label">{g.label}</div>
                {g.items.map((n) => (
                  <button
                    title={n.label}
                    aria-current={
                      (selectedPage ?? page) === n.id ? "page" : undefined
                    }
                    key={n.id}
                    onClick={() => {
                      onPage(n.id);
                      setMobile(false);
                    }}
                    className={
                      "nav-item " +
                      ((selectedPage ?? page) === n.id ? "selected" : "")
                    }
                  >
                    <Icon name={n.icon} />
                    <span>{n.label}</span>
                    {!!n.count && <b>{n.count}</b>}
                  </button>
                ))}
                {g.items[0]?.id === "deals" && subnav}
              </div>
            ))}
          </nav>
          {sidebarFooter ??
            (!accountItems && (
              <div className="sidebar-foot">
                <div className="avatar">ПК</div>
                <div>
                  <strong>{identity}</strong>
                  <small>Учётная запись</small>
                </div>
              </div>
            ))}
        </aside>
        <div className="workspace">
          <header className={"topbar" + (compactHeader ? " compact-header" : "")}>
            <div className="breadcrumb">
              <button
                className="icon-btn mobile-only"
                aria-label="Открыть меню"
                onClick={() => setMobile(true)}
              >
                <Menu />
              </button>
              {!compactHeader && <><span>Рабочее пространство</span><ChevronRight size={15} /></>}
              {compactHeader && core.data && actions}
              <strong title={compactHeader ? title : undefined}>{compactHeader ? title : item?.label || title}</strong>
            </div>
            {topSearch}
            <div className="top-actions">
              <button
                title="Обновить данные"
                className="icon-btn"
                onClick={() => void core.refresh()}
              >
                <RefreshCw size={17} />
              </button>
              <button
                title={
                  notificationPage
                    ? "Уведомления"
                    : active === "/admin"
                      ? "Журнал действий"
                      : "Поддержка"
                }
                className="icon-btn"
                onClick={() =>
                  onPage(
                    notificationPage ||
                      (nav.flatMap((g) => g.items).some((x) => x.id === "audit")
                        ? "audit"
                        : "support"),
                  )
                }
              >
                <Bell size={18} />
                {!!notificationCount && (
                  <b
                    aria-label={`Непрочитанных уведомлений: ${notificationCount}`}
                  >
                    {notificationCount}
                  </b>
                )}
              </button>
              {accountItems ? (
                <AccountMenu items={accountItems} page={page} onPage={onPage} />
              ) : (
                <span className="avatar mini">ПК</span>
              )}
            </div>
          </header>
          <div className={secondMenu && core.data ? "crm-columns" : ""}>
            {core.data && secondMenu}
            <main
              aria-label={compactHeader ? title : undefined}
              className={
                "workspace-main" + (recordLayout ? " record-layout" : "")
              }
            >
              {!compactHeader && <div className="page-heading">
                <div>
                  <h1>{title}</h1>
                  <p>{subtitle}</p>
                </div>
                {core.data && <div className="heading-actions">{actions}</div>}
              </div>}
              <Feedback core={core} />
              {core.locked ? (
                <section className="access-panel card">
                  <h2>Дополнительная защита</h2>
                  <PasswordPanel locked onSuccess={() => void core.refresh()} />
                </section>
              ) : core.signedIn === false ? (
                <section className="access-panel card">
                  <div className="icon-tile">
                    <ShieldCheck size={24} />
                  </div>
                  <h2>
                    Войдите, чтобы открыть раздел «{item?.label || title}»
                  </h2>
                  <p>
                    Войдите с учётной записью для этого кабинета.
                  </p>
                  <SignInLink next={active + "#" + page} />
                  <PageLink className="text-button" href="/docs">
                    Открыть документацию без входа
                  </PageLink>
                </section>
              ) : core.data ? (
                children
              ) : (
                !core.error && <Loading />
              )}
            </main>
          </div>
        </div>
      </div>
    </>
  );
}
export function Feedback({ core }: { core: Core }) {
  return (
    <>
      {core.error && (
        <div className="notice error" role="alert">
          {core.error}{" "}
          <button type="button" onClick={() => void core.refresh()}>
            Повторить
          </button>
        </div>
      )}
      {core.notice && (
        <div className="notice success" role="status">
          <Check size={17} />
          {core.notice}
        </div>
      )}
    </>
  );
}
export function Loading() {
  return (
    <div className="empty">
      <RefreshCw className="spin" size={24} />
      <p>Загружаем данные…</p>
    </div>
  );
}
export function Empty({ text = "Нет данных" }: { text?: string }) {
  return (
    <div className="empty">
      <Box size={28} />
      <p>{text}</p>
    </div>
  );
}
export function Badge({ children }: { children: ReactNode }) {
  const t = String(children);
  let color = "gray";
  if (
    /оплачено|принят|аккредитован|в сети|завершён|готова|опубликовано|закрыта/i.test(
      t,
    ) &&
    !/^не /i.test(t)
  )
    color = "green";
  else if (/новая|в работе|диагностика|комплектация|подключение/i.test(t))
    color = "blue";
  else if (/ожидает|проверке|документы|на доработке/i.test(t)) color = "amber";
  else if (/отменён|нет связи|приостановлен/i.test(t)) color = "red";
  return (
    <span className={"badge " + color}>
      <i />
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
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={"btn " + variant}
    >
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
        <button
          className="icon-btn"
          aria-label="Очистить"
          onClick={() => onChange("")}
        >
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
export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
export function Table({
  columns,
  rows,
}: {
  columns: string[];
  rows: ReactNode[][];
}) {
  if (!rows.length) return <Empty />;
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c}>{c}</th>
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
export function LinkButton({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button className="text-button" onClick={onClick}>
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
export function Progress({
  stages,
  current,
}: {
  stages: readonly string[];
  current: string;
}) {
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
export {
  Plus,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  Check,
  Search,
  X,
  ChevronDown,
};
