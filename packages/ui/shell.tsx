"use client";
import { Bell, ChevronRight, Menu, PanelLeftClose, RefreshCw, ShieldCheck, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Core } from "../api-client";
import { Feedback, Loading } from "./feedback";
import type { IconName } from "./icons";
import { Brand, Icon } from "./icons";
import { PageLink, SignInLink, Switcher } from "./navigation";
import { PasswordPanel } from "./password";
export type NavGroup = {
  label: string;
  items: { id: string; label: string; icon: IconName; count?: number }[];
};

export function AccountMenu({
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
      if (e.target instanceof Node && !root.current?.contains(e.target)) setOpen(false);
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
  const item = [...nav.flatMap((g) => g.items), ...(accountItems ?? [])].find((x) => x.id === page);
  return (
    <>
      <Switcher active={active} />
      <div className={"shell " + (collapsed ? "collapsed" : "")}>
        {mobile && (
          <button
            type="button"
            className="sidebar-overlay"
            aria-label="Закрыть меню"
            onClick={() => setMobile(false)}
          />
        )}
        <aside
          className={"sidebar " + (mobile ? "mobile-open" : "")}
          onClickCapture={(e) => {
            if (collapsed && e.target instanceof Element && e.target.closest(".crm-foot details > summary"))
              setCollapsed(false);
          }}
        >
          <div className="sidebar-brand">
            <Brand light />
            <button
              className="icon-btn dark desktop-only"
              aria-label={collapsed ? "Развернуть меню" : "Свернуть меню"}
              aria-expanded={!collapsed}
              onClick={() => setCollapsed(!collapsed)}
            >
              <PanelLeftClose size={18} />
            </button>
            <button className="icon-btn dark mobile-only" aria-label="Закрыть" onClick={() => setMobile(false)}>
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
                    aria-current={(selectedPage ?? page) === n.id ? "page" : undefined}
                    key={n.id}
                    onClick={() => {
                      onPage(n.id);
                      setMobile(false);
                    }}
                    className={"nav-item " + ((selectedPage ?? page) === n.id ? "selected" : "")}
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
                aria-expanded={mobile}
                onClick={() => {
                  setCollapsed(false);
                  setMobile(true);
                }}
              >
                <Menu />
              </button>
              {!compactHeader && (
                <>
                  <span>Рабочее пространство</span>
                  <ChevronRight size={15} />
                </>
              )}
              {compactHeader && core.data && actions}
              <strong title={compactHeader ? title : undefined}>{compactHeader ? title : item?.label || title}</strong>
            </div>
            {topSearch}
            <div className="top-actions">
              <button
                title="Обновить данные"
                aria-label="Обновить данные"
                className="icon-btn"
                onClick={() => void core.refresh()}
              >
                <RefreshCw size={17} />
              </button>
              <button
                title={notificationPage ? "Уведомления" : active === "/admin" ? "Журнал действий" : "Поддержка"}
                className="icon-btn"
                onClick={() =>
                  onPage(
                    notificationPage ||
                      (nav.flatMap((g) => g.items).some((x) => x.id === "audit") ? "audit" : "support"),
                  )
                }
              >
                <Bell size={18} />
                {!!notificationCount && (
                  <b aria-label={`Непрочитанных уведомлений: ${notificationCount}`}>{notificationCount}</b>
                )}
              </button>
              {accountItems ? (
                <AccountMenu items={accountItems} page={page} onPage={onPage} />
              ) : !sidebarFooter ? (
                <span className="avatar mini" title={identity}>
                  {identity
                    .trim()
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((s) => s[0])
                    .join("")
                    .toUpperCase()}
                </span>
              ) : null}
            </div>
          </header>
          <div className={secondMenu && core.data ? "crm-columns" : ""}>
            {core.data && secondMenu}
            <main
              aria-label={compactHeader ? title : undefined}
              className={"workspace-main" + (recordLayout ? " record-layout" : "")}
            >
              {!compactHeader && (
                <div className="page-heading">
                  <div>
                    <h1>{title}</h1>
                    <p>{subtitle}</p>
                  </div>
                  {core.data && <div className="heading-actions">{actions}</div>}
                </div>
              )}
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
                  <h2>Войдите, чтобы открыть раздел «{item?.label || title}»</h2>
                  <p>Войдите с учётной записью для этого кабинета.</p>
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
