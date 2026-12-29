"use client";
import { ArrowLeft, Kanban, LayoutList } from "lucide-react";
import type { CSSProperties } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useCore } from "../../packages/api-client";
import { type Ticket } from "../../packages/contracts";
import { defaults } from "../../packages/contracts/crm";
import { getCRM, rowFor, timedEvents } from "../../packages/contracts/crm-view";
import { lifecycleAlerts, serviceLabels } from "../../packages/contracts/lifecycle";
import { defaultDesk, ops } from "../../packages/contracts/operations";
import { queueCanDispatch } from "../../packages/contracts/operator-routing";
import { Badge, Card, LinkButton, SearchBox, Shell, Table } from "../../packages/ui";
import { CreateAction } from "../../packages/ui/create-action";
import { Engineers } from "../../packages/ui/engineers";
import { NotificationCenter } from "../../packages/ui/notification-center";
import { Checkout, TicketCreate, TicketDetail } from "../../packages/ui/order-tools";
import { PasswordPanel } from "../../packages/ui/password";
import { useSection } from "../../packages/ui/use-section";
import { AdminSecondary, DealFilters, adminNavigation } from "./admin-navigation";
import { BanksManager } from "./banks";
import { CatalogManager } from "./catalog-manager";
import { ContentManager, PartnersManager, PlansManager } from "./content";
import { Board, ServiceBoard, filters } from "./crm/board";
import { DealSidebar } from "./crm/deal-sidebar";
import { Deal } from "./crm/detail";
import { Inbox, Profile, SearchAll, groups, notifications, pages } from "./crm/menu";
import { Settings } from "./crm/settings";
import { DocumentsWorkspace } from "./documents";
import { Stock } from "./operations/business";
import { Customers } from "./operations/customers";
import { Dashboard } from "./operations/desk";
import { Devices } from "./operations/devices";
import { Finance } from "./operations/finance";
import { Lifecycle } from "./operations/lifecycle";
import { Reports } from "./operations/reports";
import { Tasks } from "./operations/tasks";
export default function Admin() {
  const core = useCore("admin"),
    sync = core.sync,
    d = core.data;
  const [search, setSearch] = useState(""),
    [filter, setFilter] = useState("Все"),
    [view, setView] = useState("board"),
    [serviceView, setServiceView] = useState(false),
    [selected, setSelected] = useState("all"),
    [operators, setOperators] = useState<string[]>([]),
    [center, setCenter] = useState(""),
    [time, tick] = useState(() => Date.now()),
    [newTicket, setNewTicket] = useState(false);
  const [route, setPage] = useSection(pages, true);
  const [base, id, initialColumn] = route.split("/");
  const dismissFeedback = core.dismissFeedback;
  useEffect(() => {
    dismissFeedback();
  }, [route, dismissFeedback]);
  const page = base === "orders" ? "deals" : base;
  const crm = d
      ? getCRM(d)
      : {
          config: defaults(),
          records: {},
          version: 0,
          alerts: [],
          previous: [],
        },
    c = crm.config;
  const rows = d?.orders.map((o) => rowFor(d, o, crm, time)) || [];
  const row = page === "deals" ? rows.find((x) => x.o.id === id) : undefined;
  const ticket = ["support", "repairs"].includes(page) ? d?.tickets.find((x) => x.id === id) : undefined;
  const group = groups.find((g) => g.links.includes(page));
  const items = notifications(crm, rows, time);
  const serviceDue = lifecycleAlerts(d?.orders ?? [], d?.serviceToday ?? "", false, { devices: d?.devices });
  const unread =
    d?.notificationCenter?.filter((n) => !n.read).length ?? items.filter((x) => !x.read).length + serviceDue.length;
  const nav = adminNavigation(d, rows);
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  function navigate(p: string) {
    setNewTicket(false);
    setPage(p);
    setSearch("");
    setFilter("Все");
  }
  const currentFilter = filters(c).some((f) => f.id === selected) ? selected : "all";
  const subnav =
    page === "deals" && d ? (
      <DealFilters
        c={c}
        currentFilter={currentFilter}
        rows={rows}
        select={(id) => {
          setSelected(id);
          setPage("deals");
        }}
      />
    ) : null;
  const [dealSections, setDealSections] = useState<Record<string, string>>({});
  const selectDealSection = (id: string, tab: string) => setDealSections((prev) => ({ ...prev, [id]: tab }));
  const second =
    row && d ? (
      <DealSidebar
        key={row.o.id}
        data={d}
        row={row}
        core={core}
        onDocuments={() => selectDealSection(row.o.id, "Документы")}
      />
    ) : group && !ticket && page !== "documents" ? (
      <AdminSecondary group={group} page={page} navigate={navigate} />
    ) : null;
  const tickets =
    d?.tickets.filter(
      (t) =>
        (t.subject + t.customer + t.id).toLowerCase().includes(search.toLowerCase()) &&
        (page !== "repairs" || t.kind === "Ремонт") &&
        (filter === "Все" || t.status === filter),
    ) || [];
  const creating = page === "deals" && id === "create";
  const detailTitle =
    page === "tasks" && id
      ? id === "new"
        ? "Новая задача"
        : "Карточка задачи"
      : page === "devices" && id
        ? id === "new"
          ? "Новое устройство"
          : d?.devices.find((x) => x.id === id)?.serial
        : page === "clients" && id
          ? d?.customers.find((x) => x.id === id)?.name
          : creating
            ? "Новая заявка"
            : row
              ? row.o.id + " · " + row.o.customer
              : ticket?.subject;
  const closeDetail = () => setPage(page);
  const openTicket = (t: Ticket) => {
    setPage((page === "repairs" ? "repairs" : "support") + "/" + t.id);
  };
  const desk = d ? ops(d).desk : defaultDesk;
  const [tabs, updateTabs] = useState<string[]>([]),
    [recent, remember] = useState<string[]>([]);
  const dirtyDeals = useRef(new Set<string>());
  const onDirty = useCallback((id: string, dirty: boolean) => {
    if (dirty) dirtyDeals.current.add(id);
    else dirtyDeals.current.delete(id);
  }, []);
  const visibleTabs = row && !tabs.includes(row.o.id) ? [...tabs, row.o.id] : tabs;
  const current = row?.o.id;
  useEffect(() => {
    if (!current) return;
    const t = setTimeout(() => {
      updateTabs((v) => (v.includes(current) ? v : [...v, current]));
      remember((v) => [current, ...v.filter((x) => x !== current)].slice(0, 8));
    }, 0);
    return () => clearTimeout(t);
  }, [current]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        document.querySelector<HTMLInputElement>(".crm-search input")?.focus();
      } else if (e.altKey && e.code === "KeyN") {
        e.preventDefault();
        setPage("deals/create");
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [setPage]);
  useEffect(() => {
    if (core.busy || core.error) return;
    const timer = setInterval(() => {
      if (!document.hidden) void sync();
    }, 10000);
    return () => clearInterval(timer);
  }, [core.busy, core.error, sync]);
  useEffect(() => {
    if (!d || core.busy || core.error || !timedEvents(d, time).length) return;
    const t = setTimeout(() => void core.mutate({ type: "runTimers" }), 500);
    return () => clearTimeout(t);
  }, [core, d, time]);
  useEffect(() => {
    if (!d || core.busy || core.error || !queueCanDispatch(d, getCRM(d), time)) return;
    const timer = setTimeout(() => void core.mutate({ type: "dispatchQueue" }), 500);
    return () => clearTimeout(timer);
  }, [core, d, time]);
  const starred = desk.favorites.includes(page);
  return (
    <div
      style={
        {
          "--op-left": desk.left + "px",
          "--op-right": desk.right + "px",
          "--op-second": desk.second + "px",
        } as CSSProperties
      }
      className={"admin-crm" + (desk.density ? " op-tight" : "") + (c.theme ? " crm-dark" : "")}
    >
      <Shell
        active="/admin"
        nav={nav}
        page={page}
        onPage={navigate}
        selectedPage={group?.root || page}
        secondMenu={second}
        subnav={subnav}
        sidebarFooter={
          d ? (
            <>
              <div className="op-shortcuts">
                {desk.favorites.map((x) => (
                  <a href={"#" + x} key={x}>
                    ★ {pages[x]}
                  </a>
                ))}
                {recent.length > 0 && (
                  <details>
                    <summary>Недавние заявки</summary>
                    {recent.map((x) => (
                      <a href={"#deals/" + x} key={x}>
                        {x} · {d.orders.find((o) => o.id === x)?.customer}
                      </a>
                    ))}
                  </details>
                )}
              </div>
              <Profile c={c} count={unread} crm={crm} core={core} />
            </>
          ) : null
        }
        notificationPage="inbox"
        notificationCount={unread}
        topSearch={
          d ? (
            <>
              <SearchAll core={core} rows={rows} />
              <button
                title="Избранное"
                className="icon-btn"
                onClick={() =>
                  void core.mutate({
                    type: "desk",
                    data: {
                      ...desk,
                      favorites: starred ? desk.favorites.filter((x) => x !== page) : [...desk.favorites, page],
                    },
                  })
                }
              >
                {starred ? "★" : "☆"}
              </button>
            </>
          ) : null
        }
        title={detailTitle || pages[page]}
        subtitle=""
        compactHeader
        recordLayout={!!detailTitle}
        core={core}
        identity="Главная админка"
        actions={
          detailTitle ? (
            <button
              type="button"
              className="icon-btn"
              title="Назад к списку"
              aria-label="Назад к списку"
              onClick={closeDetail}
            >
              <ArrowLeft size={18} />
            </button>
          ) : undefined
        }
      >
        {d && visibleTabs.length > 0 && (
          <nav className="op-tabs">
            {visibleTabs.map((x) => (
              <span key={x} className={current === x ? "on" : ""}>
                <a href={"#deals/" + x}>
                  {x} · {d.orders.find((o) => o.id === x)?.customer}
                </a>
                <button
                  aria-label={"Закрыть " + x}
                  onClick={() => {
                    if (dirtyDeals.current.has(x) && !confirm("Закрыть заявку и отменить несохранённые правки?"))
                      return;
                    updateTabs((v) => v.filter((y) => y !== x));
                    setDealSections((v) => Object.fromEntries(Object.entries(v).filter(([key]) => key !== x)));
                    if (current === x) setPage("deals");
                  }}
                >
                  ×
                </button>
              </span>
            ))}
          </nav>
        )}
        {d &&
          visibleTabs.map((x) => {
            const entry = rows.find((y) => y.o.id === x);
            return entry ? (
              <div key={x} hidden={x !== current}>
                <Deal
                  row={entry}
                  core={core}
                  c={c}
                  tab={dealSections[x] ?? "Обзор"}
                  go={(tab) => selectDealSection(x, tab)}
                  active={x === current}
                  onDirty={onDirty}
                />
              </div>
            ) : null;
          })}
        {!d ? null : creating ? (
          <Card>
            <Checkout operator initialColumn={initialColumn} core={core} onCreated={(id) => navigate("deals/" + id)} />
          </Card>
        ) : row ? null : ticket ? (
          <TicketDetail key={ticket.id} ticket={ticket} core={core} onClose={closeDetail} editable page />
        ) : page === "dashboard" ? (
          <Dashboard key="dashboard" core={core} rows={rows} time={time} onCreate={() => navigate("deals/create")} />
        ) : page === "tasks" ? (
          <Tasks key={route} id={id} parentId={initialColumn} core={core} go={navigate} time={time} />
        ) : page === "warehouse" ? (
          <Stock key={id || "stock"} core={core} initialOrder={id} />
        ) : page === "reg0" ? (
          <Lifecycle key={id || "registry"} core={core} id={id} />
        ) : page === "finance" ? (
          <Finance core={core} />
        ) : page.startsWith("reports") ? (
          <Reports key={page} page={page} rows={rows} core={core} now={time} />
        ) : page === "deals" ? (
          <Board
            core={core}
            c={c}
            rows={rows}
            open={(id) => setPage("deals/" + id)}
            filter={currentFilter}
            setFilter={setSelected}
            operators={operators}
            setOperators={setOperators}
            go={navigate}
            search={search}
            setSearch={setSearch}
            view={view}
            setView={setView}
          />
        ) : page === "clients" ? (
          <Customers key={id || "list"} id={id} core={core} rows={rows} />
        ) : page === "devices" ? (
          <Devices key={id || "list"} core={core} id={id} />
        ) : page === "documents" ? (
          <DocumentsWorkspace key={route} setup={initialColumn === "setup"} bankId={id || d.banks[0]?.id} core={core} />
        ) : page === "support" || page === "repairs" ? (
          <Card>
            <div className="toolbar">
              <SearchBox value={search} onChange={setSearch} placeholder="Тема, клиент, номер" />
              <select value={filter} onChange={(e) => setFilter(e.target.value)}>
                {["Все", "Новая", "В работе", "Диагностика", "Ожидает запчасти", "Готова", "Закрыта"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <CreateAction
                label={page === "repairs" ? "Новый ремонт" : "Новое обращение"}
                onClick={() => setNewTicket(true)}
              />
              <div className="grow" />
              <div className="segmented">
                <button className={serviceView ? "active" : ""} onClick={() => setServiceView(true)}>
                  <Kanban size={16} /> Доска
                </button>
                <button className={!serviceView ? "active" : ""} onClick={() => setServiceView(false)}>
                  <LayoutList size={16} /> Список
                </button>
              </div>
            </div>
            {serviceView ? (
              <ServiceBoard tickets={tickets} open={openTicket} core={core} c={c} />
            ) : (
              <Table
                columns={["Обращение", "Клиент", "Категория", "Статус", "Исполнитель"]}
                rows={tickets.map((t) => [
                  <>
                    <LinkButton onClick={() => openTicket(t)}>{t.subject}</LinkButton>
                    <small>{t.id}</small>
                  </>,
                  t.customer,
                  t.kind,
                  <Badge key="s">{t.status}</Badge>,
                  d.partners.find((p) => p.id === t.partner)?.name || t.owner,
                ])}
              />
            )}
          </Card>
        ) : page === "banks" ? (
          <BanksManager key={id} core={core} initialBank={id} />
        ) : page === "partners" ? (
          <PartnersManager core={core} />
        ) : page === "plans" ? (
          <PlansManager core={core} />
        ) : page === "news" || page === "docs" ? (
          <ContentManager key={page} core={core} kind={page} />
        ) : page === "audit" ? (
          <Card>
            <Table
              columns={["Дата", "Действие", "Объект"]}
              rows={d.audit
                .slice()
                .sort((a, b) => b.created.localeCompare(a.created))
                .map((a) => [new Date(a.created).toLocaleString("ru-RU"), a.action, a.entity])}
            />
          </Card>
        ) : page === "inbox" ? (
          d?.notificationCenter ? (
            <NotificationCenter core={core} role="admin" />
          ) : (
            <>
              <Card title="Требуют обслуживания">
                {serviceDue.length ? (
                  serviceDue.map((a) => (
                    <div className="list-item" key={a.orderId + a.kind + a.date}>
                      <a href={"#reg0/" + a.orderId}>
                        {a.orderId} · {serviceLabels[a.kind]} · {a.date}
                      </a>
                      <small>
                        {a.daysLeft < 0 ? "Просрочено на " + -a.daysLeft + " дн." : "Осталось " + a.daysLeft + " дн."}
                      </small>
                    </div>
                  ))
                ) : (
                  <p className="muted">Нет истекающих сроков</p>
                )}
              </Card>
              <Inbox items={items} core={core} />
            </>
          )
        ) : page === "engineers" ? (
          <Engineers
            key={center}
            core={core}
            partner={center || d.partners[0]?.id || ""}
            toolbar={
              <select
                aria-label="Центр"
                value={center || d.partners[0]?.id || ""}
                onChange={(e) => setCenter(e.target.value)}
              >
                {d.partners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            }
          />
        ) : page === "security" ? (
          <Card title="Дополнительный пароль">
            <PasswordPanel onSuccess={() => void core.refresh()} />
          </Card>
        ) : page === "catalog" || page === "extras" ? (
          <CatalogManager core={core} services={page === "extras"} />
        ) : (
          <Settings key={page + crm.version} core={core} page={page} crm={crm} />
        )}
        {newTicket && (
          <TicketCreate
            core={core}
            repair={page === "repairs"}
            customers={d?.customers.map((c) => c.name) || []}
            onClose={() => setNewTicket(false)}
          />
        )}
      </Shell>
    </div>
  );
}
