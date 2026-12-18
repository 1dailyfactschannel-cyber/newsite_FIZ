"use client";
import "./crm/admin.css";
import "./operations/operations.css";
import { Tasks } from "./operations/tasks";
import { Customers } from "./operations/customers";
import { Stock, Finance, Reports } from "./operations/business";
import { Dashboard } from "./operations/desk";
import { ops, defaultDesk, tasks } from "../../packages/contracts/operations";
import type { CSSProperties } from "react";
import { Engineers } from "../../packages/ui/engineers";
import { PasswordPanel } from "../../packages/ui/password";
import { getCRM, rowFor, timedEvents } from "../../packages/contracts/crm-view";
import { defaults } from "../../packages/contracts/crm";
import { Deal } from "./crm/detail";
import { Board, ServiceBoard, filters } from "./crm/board";
import { Settings } from "./crm/settings";
import {
  groups,
  Profile,
  pages,
  SearchAll,
  Inbox,
  notifications,
} from "./crm/menu";
import { DocumentsWorkspace } from "./documents";
import { BanksManager } from "./banks";
import { useState, useEffect, useRef, useCallback } from "react";
import { Kanban, LayoutList, Plus, ArrowLeft } from "lucide-react";
import { useSection } from "../../packages/ui/use-section";
import { useCore } from "../../packages/api-client";
import { money, products, extras, type Ticket } from "../../packages/contracts";
import {
  Badge,
  Button,
  Card,
  LinkButton,
  SearchBox,
  Shell,
  Table,
  type NavGroup,
} from "../../packages/ui";
import {
  Checkout,
  TicketCreate,
  TicketDetail,
} from "../../packages/ui/order-tools";
import { ContentManager, PlansManager, PartnersManager } from "./content";
export default function Admin() {
  const core = useCore(),
    sync = core.sync,
    d = core.data;
  const [search, setSearch] = useState(""),
    [filter, setFilter] = useState("Все"),
    [view, setView] = useState("board"),
    [serviceView, setServiceView] = useState(false),
    [selected, setSelected] = useState("all"),
    [center, setCenter] = useState(""),
    [time, tick] = useState(() => Date.now()),
    [newTicket, setNewTicket] = useState(false);
  const [route, setPage] = useSection(pages, true);
  const [base, id, initialColumn] = route.split("/");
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
  const ticket = ["support", "repairs"].includes(page)
    ? d?.tickets.find((x) => x.id === id)
    : undefined;
  const group = groups.find((g) =>
    g.links.includes(page === "documents" ? "banks" : page),
  );
  const items = notifications(crm, rows, time);
  const unread = items.filter((x) => !x.read).length;
  const nav: NavGroup[] = [
    {
      label: "Рабочее пространство",
      items: [{ id: "dashboard", label: "Главная", icon: "LayoutDashboard" }],
    },
    {
      label: "",
      items: [
        {
          id: "deals",
          label: "Заявки",
          icon: "ClipboardList",
          count: rows.filter((r) => r.belongs("new")).length,
        },
      ],
    },
    {
      label: "",
      items: [
        {
          id: "tasks",
          label: "Задачи",
          icon: "FileText",
          count: d
            ? tasks(d).filter((t) => !t.done && t.who === "me").length
            : 0,
        },
        { id: "clients", label: "Клиенты", icon: "Users" },
        { id: "devices", label: "Продукты", icon: "Package" },
        { id: "warehouse", label: "Склад", icon: "Store" },
        {
          id: "support",
          label: "Сервис",
          icon: "Headphones",
          count: d?.tickets.filter((t) => t.status === "Новая").length,
        },
        { id: "finance", label: "Финансы", icon: "Wallet" },
        { id: "reports", label: "Аналитика", icon: "Activity" },
        { id: "layout", label: "Управление", icon: "Settings" },
      ],
    },
  ];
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
  const currentFilter = filters(c).some((f) => f.id === selected)
    ? selected
    : "all";
  const subnav =
    page === "deals" && d ? (
      <div className="crm-filters">
        {filters(c)
          .filter((f) => f.pin)
          .map((f) => (
            <button
              className={currentFilter === f.id ? "chosen" : ""}
              key={f.id}
              onClick={() => {
                setSelected(f.id);
                setPage("deals");
              }}
            >
              <span style={{ color: f.color || undefined }}>{f.icon}</span>
              {f.name}
              {f.counter && <b>{rows.filter((r) => r.belongs(f.id)).length}</b>}
            </button>
          ))}
        <a href="#filters">Настроить фильтры</a>
      </div>
    ) : null;
  const second =
    group && !ticket && page !== "documents" ? (
      <nav className="crm-secondary">
        <h3>{group.name}</h3>
        {group.links.map((k) => (
          <div key={k}>
            {["staff", "news", "prefs"].includes(k) && (
              <small>
                {k === "staff"
                  ? "Команда"
                  : k === "news"
                    ? "Клиентский сайт"
                    : "Система"}
              </small>
            )}
            <button
              className={k === page ? "chosen" : ""}
              onClick={() => navigate(k)}
            >
              {pages[k]}
            </button>
          </div>
        ))}
      </nav>
    ) : null;
  const tickets =
    d?.tickets.filter(
      (t) =>
        (t.subject + t.customer + t.id)
          .toLowerCase()
          .includes(search.toLowerCase()) &&
        (page !== "repairs" || t.kind === "Ремонт") &&
        (filter === "Все" || t.status === filter),
    ) || [];
  const creating = page === "deals" && id === "create";
  const detailTitle =
    page === "tasks" && id
      ? id === "new"
        ? "Новая задача"
        : "Карточка задачи"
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
  const dirtyDeals=useRef(new Set<string>());
  const onDirty=useCallback((id:string,dirty:boolean)=>{if(dirty)dirtyDeals.current.add(id);else dirtyDeals.current.delete(id)},[]);
  const visibleTabs =
    row && !tabs.includes(row.o.id) ? [...tabs, row.o.id] : tabs;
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
    if (page !== "deals" || id || core.busy || core.error) return;
    const timer = setInterval(() => {
      if (!document.hidden) void sync();
    }, 20000);
    return () => clearInterval(timer);
  }, [page, id, core.busy, core.error, sync]);
  useEffect(() => {
    if (!d || core.busy || core.error || !timedEvents(d, time).length) return;
    const t = setTimeout(() => void core.mutate({ type: "runTimers" }), 500);
    return () => clearTimeout(t);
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
      className={
        "admin-crm" +
        (desk.density ? " op-tight" : "") +
        (c.theme ? " crm-dark" : "")
      }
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
              <Profile c={c} count={unread} />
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
                      favorites: starred
                        ? desk.favorites.filter((x) => x !== page)
                        : [...desk.favorites, page],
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
        subtitle={
          row
            ? "Заявка · " + row.col.name
            : ticket
              ? ticket.id
              : page === "deals"
                ? "Воронка продаж"
                : page === "dashboard"
                  ? "Продажи, оборудование и сервис"
                  : ""
        }
        recordLayout={!!detailTitle}
        core={core}
        identity="Главная админка"
        actions={
          detailTitle ? (
            <Button variant="secondary" onClick={closeDetail}>
              <ArrowLeft size={17} /> Назад к списку
            </Button>
          ) : page === "tasks" ? (
            <Button onClick={() => navigate("tasks/new")}>
              + Новая задача
            </Button>
          ) : ["dashboard", "deals", "orders"].includes(page) ? (
            <Button onClick={() => navigate("deals/create")}>
              <Plus size={17} /> Новая заявка
            </Button>
          ) : ["support", "repairs"].includes(page) ? (
            <Button onClick={() => setNewTicket(true)}>
              <Plus size={17} /> Обращение
            </Button>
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
                    if(dirtyDeals.current.has(x)&&!confirm("Закрыть заявку и отменить несохранённые правки?"))return;
                    updateTabs((v) => v.filter((y) => y !== x));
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
                <Deal row={entry} core={core} c={c} active={x===current} onDirty={onDirty}/>
              </div>
            ) : null;
          })}
        {!d ? null : creating ? (
          <Card>
            <Checkout
              operator
              initialColumn={initialColumn}
              core={core}
              onCreated={(id) => navigate("deals/" + id)}
            />
          </Card>
        ) : row ? null : ticket ? (
          <TicketDetail
            key={ticket.id}
            ticket={ticket}
            core={core}
            onClose={closeDetail}
            editable
            page
          />
        ) : page === "dashboard" ? (
          <Dashboard key="dashboard" core={core} rows={rows} time={time} />
        ) : page === "tasks" ? (
          <Tasks
            key={route}
            id={id} parentId={initialColumn}
            core={core}
            go={navigate}
            time={time}
          />
        ) : page === "warehouse" ? (
          <Stock core={core} />
        ) : page === "finance" ? (
          <Finance core={core} />
        ) : page === "reports" ? (
          <Reports rows={rows} core={core} />
        ) : page === "deals" ? (
          <Board
            core={core}
            c={c}
            rows={rows}
            open={(id) => setPage("deals/" + id)}
            filter={currentFilter}
            setFilter={setSelected}
            go={navigate}
            search={search}
            setSearch={setSearch}
            view={view}
            setView={setView}
          />
        ) : page === "clients" ? (
          <Customers key={id || "list"} id={id} core={core} rows={rows} />
        ) : page === "devices" ? (
          <Card>
            <Table
              columns={[
                "Устройство",
                "Серийный номер",
                "Владелец",
                "Точка",
                "ПО",
                "Состояние",
              ]}
              rows={d.devices
                .filter((dev) => !id || dev.id === id)
                .map((dev) => [
                  dev.model,
                  dev.serial,
                  dev.customer,
                  dev.location,
                  dev.version,
                  <Badge key="s">{dev.status}</Badge>,
                ])}
            />
            <div className="banner-note">
              Состояние устройств демонстрационное. Телеметрия оборудования не
              подключена.
            </div>
          </Card>
        ) : page === "documents" ? (
          <DocumentsWorkspace
            key={id}
            bankId={id || d.banks[0]?.id}
            core={core}
          />
        ) : page === "support" || page === "repairs" ? (
          <Card>
            <div className="toolbar">
              <SearchBox
                value={search}
                onChange={setSearch}
                placeholder="Тема, клиент, номер"
              />
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                {[
                  "Все",
                  "Новая",
                  "В работе",
                  "Диагностика",
                  "Ожидает запчасти",
                  "Готова",
                  "Закрыта",
                ].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="segmented">
              <button
                className={serviceView ? "active" : ""}
                onClick={() => setServiceView(true)}
              >
                <Kanban size={16} /> Доска
              </button>
              <button
                className={!serviceView ? "active" : ""}
                onClick={() => setServiceView(false)}
              >
                <LayoutList size={16} /> Список
              </button>
            </div>
            {serviceView ? (
              <ServiceBoard
                tickets={tickets}
                open={openTicket}
                core={core}
                c={c}
              />
            ) : (
              <Table
                columns={[
                  "Обращение",
                  "Клиент",
                  "Категория",
                  "Статус",
                  "Исполнитель",
                ]}
                rows={tickets.map((t) => [
                  <>
                    <LinkButton onClick={() => openTicket(t)}>
                      {t.subject}
                    </LinkButton>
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
          <BanksManager core={core} />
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
                .map((a) => [
                  new Date(a.created).toLocaleString("ru-RU"),
                  a.action,
                  a.entity,
                ])}
            />
          </Card>
        ) : page === "inbox" ? (
          <Inbox items={items} core={core} />
        ) : page === "engineers" ? (
          <>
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
            <Engineers
              key={center}
              core={core}
              partner={center || d.partners[0]?.id || ""}
            />
          </>
        ) : page === "security" ? (
          <Card title="Дополнительный пароль">
            <PasswordPanel onSuccess={() => void core.refresh()} />
          </Card>
        ) : page === "catalog" || page === "extras" ? (
          <Card>
            <Table
              columns={["Наименование", "Стоимость"]}
              rows={(page === "catalog" ? products : extras).map((x) => [
                x.name,
                money(x.price),
              ])}
            />
          </Card>
        ) : (
          <Settings
            key={page + crm.version}
            core={core}
            page={page}
            crm={crm}
          />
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
