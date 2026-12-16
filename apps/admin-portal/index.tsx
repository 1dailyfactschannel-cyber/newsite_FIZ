"use client";
import { DocumentsWorkspace } from "./documents";
import { BanksManager } from "./banks";
import { useState } from "react";
import { Kanban, LayoutList, Plus, Clock3 } from "lucide-react";
import { useSection } from "../../packages/ui/use-section";
import { useCore } from "../../packages/api-client";
import {
  money,
  stages,
  type Order,
  type Ticket,
  type Customer,
} from "../../packages/contracts";
import {
  Badge,
  Button,
  Card,
  LinkButton,
  Modal,
  SearchBox,
  Shell,
  Stat,
  Table,
  Timeline,
  type NavGroup,
} from "../../packages/ui";
import {
  Checkout,
  OrderDetail,
  TicketCreate,
  TicketDetail,
} from "../../packages/ui/order-tools";
import { ContentManager, PlansManager, PartnersManager } from "./content";
export default function Admin() {
  const core = useCore(),
    d = core.data;
  const [search, setSearch] = useState(""),
    [filter, setFilter] = useState("Все"),
    [view, setView] = useState("kanban"),
    [order, setOrder] = useState<Order | null>(null),
    [ticket, setTicket] = useState<Ticket | null>(null),
    [client, setClient] = useState<Customer | null>(null),
    [checkout, setCheckout] = useState(false),
    [newTicket, setNewTicket] = useState(false);
  const nav: NavGroup[] = [
    {
      label: "Рабочее пространство",
      items: [{ id: "dashboard", label: "Обзор", icon: "LayoutDashboard" }],
    },
    {
      label: "Продажи",
      items: [
        {
          id: "deals",
          label: "Заявки и сделки",
          icon: "ClipboardList",
          count: d?.orders.filter((o) => o.stage === "Новая заявка").length,
        },
        { id: "orders", label: "Заказы", icon: "ShoppingCart" },
        { id: "clients", label: "Клиенты", icon: "Users" },
        { id: "documents", label: "Документы", icon: "FileText" },
      ],
    },
    {
      label: "Продукты",
      items: [
        { id: "devices", label: "Устройства", icon: "Monitor" },
        { id: "banks", label: "Банки и условия", icon: "Building2" },
        { id: "plans", label: "Тарифы и подписки", icon: "Wallet" },
      ],
    },
    {
      label: "Сервис",
      items: [
        {
          id: "support",
          label: "Обращения",
          icon: "Headphones",
          count: d?.tickets.filter((t) => t.status === "Новая").length,
        },
        { id: "repairs", label: "Ремонт", icon: "Wrench" },
        { id: "partners", label: "Сервисные центры", icon: "Building2" },
      ],
    },
    {
      label: "Управление",
      items: [
        { id: "news", label: "Новости сайта", icon: "Newspaper" },
        { id: "docs", label: "Документация", icon: "BookOpen" },
        { id: "roles", label: "Роли и права", icon: "ShieldCheck" },
        { id: "audit", label: "Журнал действий", icon: "History" },
      ],
    },
  ];
  const titles: Record<string, [string, string]> = {
    dashboard: [
      "Обзор бизнеса",
      "Продажи, оборудование и сервис в одном пространстве",
    ],
    deals: [
      "Заявки и сделки",
      "Воронка продаж · управление процессом от заявки до подключения",
    ],
    orders: ["Заказы", "Комплектация, оплата и этапы исполнения"],
    clients: ["Клиенты", "Организации и история взаимодействия"],
    documents: ["Документы", "Библиотека банковских комплектов и проверка документов клиентов"],
    devices: ["Устройства", "Реестр оборудования и демонстрационные паспорта"],
    plans: ["Тарифы и подписки", "Управление предложениями публичного сайта"],
    support: ["Обращения", "Единая очередь поддержки клиентов"],
    repairs: ["Ремонт", "Диагностика, обслуживание и эскалация"],
    banks: ["Банки и шаблоны", "Условия эквайринга и пакеты документов"],
    partners: ["Сервисные центры", "Аккредитация, услуги, заявки и география"],
    news: ["Новости сайта", "Публикации и визуальный редактор"],
    docs: ["Документация", "Категории, инструкции и публикации"],
    roles: [
      "Роли и права",
      "Проектная модель доступа",
    ],
    audit: ["Журнал действий", "История операций в Core API"],
  };
  const [page, setPage] = useSection(titles);
  function navigate(p: string) {
    if (Object.hasOwn(titles, p)) {
      setPage(p);
      setSearch("");
      setFilter("Все");
    }
  }
  const orders =
    d?.orders.filter(
      (o) =>
        (o.customer + o.id + o.product + o.city)
          .toLowerCase()
          .includes(search.toLowerCase()) &&
        (filter === "Все" || o.stage === filter),
    ) || [];
  const tickets =
    d?.tickets.filter(
      (t) =>
        (t.subject + t.customer + t.id)
          .toLowerCase()
          .includes(search.toLowerCase()) &&
        (page !== "repairs" || t.kind === "Ремонт") &&
        (filter === "Все" || t.status === filter),
    ) || [];
  const amount = d?.orders.reduce((a, b) => a + b.amount, 0) || 0;
  const paid =
    d?.orders
      .filter((o) => o.payment === "Оплачено")
      .reduce((a, b) => a + b.amount, 0) || 0;
  const orderTable = (rows: Order[]) => (
    <Table
      columns={[
        "Заказ / клиент",
        "Решение",
        "Сумма",
        "Этап",
        "Оплата",
        "Менеджер",
      ]}
      rows={rows.map((o) => [
        <>
          <LinkButton onClick={() => setOrder(o)}>{o.id}</LinkButton>
          <small>{o.customer}</small>
        </>,
        o.product,
        money(o.amount),
        <Badge key="s">{o.stage}</Badge>,
        <Badge key="p">{o.payment}</Badge>,
        o.manager,
      ])}
    />
  );
  return (
    <Shell
      active="/admin"
      nav={nav}
      page={page}
      onPage={navigate}
      title={titles[page][0]}
      subtitle={titles[page][1]}
      core={core}
      identity="Главная админка"
      actions={
        ["dashboard", "deals", "orders"].includes(page) ? (
          <Button onClick={() => setCheckout(true)}>
            <Plus size={17} /> Новая заявка
          </Button>
        ) : ["support", "repairs"].includes(page) ? (
          <Button onClick={() => setNewTicket(true)}>
            <Plus size={17} /> Обращение
          </Button>
        ) : undefined
      }
    >
      {!d ? null : page === "dashboard" ? (
        <>
          <div className="stat-grid">
            <Stat
              label="Объём заказов"
              value={money(amount)}
              detail={d.orders.length + " заказов всего"}
              icon="Wallet"
            />
            <Stat
              label="Оплачено"
              value={money(paid)}
              detail={
                d.orders.filter((x) => x.payment === "Оплачено").length +
                " подтверждённых оплат"
              }
              icon="CreditCard"
            />
            <Stat
              label="Клиенты"
              value={d.customers.length}
              detail={d.devices.length + " устройств в реестре"}
              icon="Users"
            />
            <Stat
              label="Активные обращения"
              value={d.tickets.filter((t) => t.status !== "Закрыта").length}
              detail={
                d.partners.filter((p) => p.status === "Аккредитован").length +
                " аккредитованных центра"
              }
              icon="Headphones"
            />
          </div>
          <div className="two-col">
            <Card
              title="Воронка продаж"
              extra={
                <LinkButton onClick={() => navigate("deals")}>
                  Открыть CRM
                </LinkButton>
              }
            >
              {stages.slice(0, -1).map((s) => (
                <div key={s} className="bar-row">
                  <span>{s}</span>
                  <div className="bar">
                    <span
                      style={{
                        width:
                          (d.orders.filter((o) => o.stage === s).length /
                            Math.max(1, d.orders.length)) *
                          100 +
                          "%",
                      }}
                    />
                  </div>
                  <b>{d.orders.filter((o) => o.stage === s).length}</b>
                </div>
              ))}
            </Card>
            <Card
              title="Последние события"
              extra={
                <LinkButton onClick={() => navigate("audit")}>
                  Весь журнал
                </LinkButton>
              }
            >
              <Timeline
                history={JSON.stringify(
                  d.audit
                    .slice()
                    .sort((a, b) => a.created.localeCompare(b.created))
                    .slice(-5)
                    .map((a) => ({
                      text: a.action + " · " + a.entity,
                      at: a.created,
                    })),
                )}
              />
            </Card>
          </div>
          <Card
            title="Последние заказы"
            extra={
              <LinkButton onClick={() => navigate("orders")}>
                Все заказы
              </LinkButton>
            }
          >
            {orderTable(
              d.orders
                .slice()
                .sort((a, b) => b.created.localeCompare(a.created))
                .slice(0, 6),
            )}
          </Card>
          <Card
            title="Внимание требуется"
            extra={
              <LinkButton onClick={() => navigate("support")}>
                Поддержка
              </LinkButton>
            }
          >
            {d.tickets
              .filter((t) => t.status !== "Закрыта")
              .map((t) => (
                <div className="list-item row" key={t.id}>
                  <div className="icon-tile">
                    <Clock3 size={18} />
                  </div>
                  <div className="grow">
                    <LinkButton onClick={() => setTicket(t)}>
                      {t.subject}
                    </LinkButton>
                    <div className="small muted">
                      {t.customer} · {t.id}
                    </div>
                  </div>
                  <Badge>{t.status}</Badge>
                </div>
              ))}
          </Card>
        </>
      ) : page === "deals" || page === "orders" ? (
        <>
          <div className="toolbar">
            <SearchBox
              value={search}
              onChange={setSearch}
              placeholder="Клиент, номер, решение"
            />
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              {["Все", ...stages].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <div className="grow" />
            {page === "deals" && (
              <div className="segmented">
                <button
                  className={view === "kanban" ? "active" : ""}
                  onClick={() => setView("kanban")}
                >
                  <Kanban size={16} /> Доска
                </button>
                <button
                  className={view === "list" ? "active" : ""}
                  onClick={() => setView("list")}
                >
                  <LayoutList size={16} /> Список
                </button>
              </div>
            )}
          </div>
          {page === "deals" && view === "kanban" ? (
            <div className="kanban">
              {stages.map((s) => {
                const list = orders.filter((o) => o.stage === s);
                return (
                  <div
                    key={s}
                    className="kanban-column"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const id = e.dataTransfer.getData("text/plain");
                      if (d.orders.some((o) => o.id === id))
                        void core.mutate({ type: "moveOrder", id, stage: s });
                    }}
                  >
                    <div className="kanban-heading">
                      <span />
                      {s}
                      <b>{list.length}</b>
                    </div>
                    <div className="kanban-sum">
                      {money(list.reduce((a, b) => a + b.amount, 0))}
                    </div>
                    {list.map((o) => (
                      <div
                        key={o.id}
                        tabIndex={0}
                        role="button"
                        draggable
                        onDragStart={(e) =>
                          e.dataTransfer.setData("text/plain", o.id)
                        }
                        onClick={() => setOrder(o)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") setOrder(o);
                        }}
                        className="kanban-card"
                      >
                        <small>
                          {o.id} · {o.city}
                        </small>
                        <h3>{o.customer}</h3>
                        <p>
                          {o.product} · {o.quantity} шт.
                        </p>
                        <strong>{money(o.amount)}</strong>
                        <div className="card-footer">
                          <small>{o.manager}</small>
                          <Badge>{o.payment}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          ) : (
            <Card>{orderTable(orders)}</Card>
          )}
        </>
      ) : page === "clients" ? (
        <Card>
          <div className="toolbar">
            <SearchBox
              value={search}
              onChange={setSearch}
              placeholder="Поиск клиентов"
            />
          </div>
          <Table
            columns={["Организация", "Email", "Город", "Заказы", "Устройства"]}
            rows={d.customers
              .filter((c) =>
                (c.name + c.email + c.city)
                  .toLowerCase()
                  .includes(search.toLowerCase()),
              )
              .map((c) => [
                <LinkButton key="name" onClick={() => setClient(c)}>
                  {c.name}
                </LinkButton>,
                c.email,
                c.city,
                d.orders.filter((o) => o.customer === c.name).length,
                d.devices.filter((o) => o.customer === c.name).length,
              ])}
          />
        </Card>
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
            rows={d.devices.map((dev) => [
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
        <DocumentsWorkspace core={core} />
      ) : page === "support" || page === "repairs" ? (
        <Card>
          <div className="toolbar">
            <SearchBox
              value={search}
              onChange={setSearch}
              placeholder="Тема, клиент, номер"
            />
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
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
                <LinkButton onClick={() => setTicket(t)}>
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
        </Card>
      ) : page === "banks" ? (<BanksManager core={core} />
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
      ) : (
        <Card title="Целевая матрица ролей">
          <div className="banner-note">
            У каждого пользователя своё демо-пространство. Роли ниже —
            проектная матрица, а не активные правила авторизации. Реальная
            изоляция организаций — следующий этап.
          </div>
          <Table
            columns={["Роль", "Продажи", "Документы", "Сервис", "Управление"]}
            rows={[
              ["Администратор", "Полный", "Полный", "Полный", "Полный"],
              ["Менеджер продаж", "Изменение", "Изменение", "Просмотр", "Нет"],
              [
                "Сервисный менеджер",
                "Просмотр",
                "Просмотр",
                "Изменение",
                "Нет",
              ],
              ["Контент-менеджер", "Нет", "Нет", "Нет", "Новости и docs"],
              ["Аудитор", "Просмотр", "Просмотр", "Просмотр", "Просмотр"],
            ]}
          />
        </Card>
      )}
      {checkout && <Checkout core={core} onClose={() => setCheckout(false)} />}
      {order && (
        <OrderDetail
          order={order}
          core={core}
          onClose={() => setOrder(null)}
          admin
        />
      )}
      {ticket && (
        <TicketDetail
          ticket={ticket}
          core={core}
          onClose={() => setTicket(null)}
          editable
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
      {client && (
        <Modal title={client.name} wide onClose={() => setClient(null)}>
          <div className="meta-grid">
            <div>
              <small>Email</small>
              <strong>{client.email}</strong>
            </div>
            <div>
              <small>Город</small>
              <strong>{client.city}</strong>
            </div>
          </div>
          <div className="separator" />
          <h3 className="section-title">Заказы клиента</h3>
          {orderTable(
            d?.orders.filter((o) => o.customer === client.name) || [],
          )}
          <div className="separator" />
          <h3 className="section-title">Обращения</h3>
          {d?.tickets
            .filter((t) => t.customer === client.name)
            .map((t) => (
              <div className="row between list-item" key={t.id}>
                <LinkButton
                  onClick={() => {
                    setClient(null);
                    setTicket(t);
                  }}
                >
                  {t.subject}
                </LinkButton>
                <Badge>{t.status}</Badge>
              </div>
            ))}
        </Modal>
      )}
    </Shell>
  );
}
