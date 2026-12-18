"use client";
import { useState } from "react";
import { Finance } from "./finance";
import { Profile, CustomerSettings, CustomerChat } from "./customer-tools";
import { useSection } from "../../packages/ui/use-section";
import { useCore } from "../../packages/api-client";
import {
  money,
  stages,
  type Order,
  type Ticket,
} from "../../packages/contracts";
import {
  Badge,
  Button,
  Card,
  Empty,
  Icon,
  LinkButton,
  Progress,
  Shell,
  Table,
  type NavGroup,
} from "../../packages/ui";
import {
  Checkout,
  OrderDetail,
  TicketCreate,
} from "../../packages/ui/order-tools";
export default function CustomerPortal({
  initialCustomer = "ООО «Вектор»",
  initialOrder,
}: {
  initialCustomer?: string;
  initialOrder?: string;
}) {
  const core = useCore(),
    d = core.data;
  const [customer, setCustomer] = useState(""),
    [topic, setTopic] = useState(""),
    [replacement, setReplacement] = useState(false),
    [ticketTab, setTicketTab] = useState<"active" | "closed">("active"),
    [order, setOrder] = useState<Order | null>(null),
    [ticket, setTicket] = useState<Ticket | null>(null),
    [checkout, setCheckout] = useState(false),
    [newTicket, setNewTicket] = useState(false);
  const target = customer || d?.orders.find((o) => o.id === initialOrder)?.customer || initialCustomer;
  const org = d?.customers.find((c) => c.name === target) || d?.customers[0];
  const name = org?.name || customer;
  const orders = d?.orders.filter((o) => o.customer === name) || [],
    tickets = d?.tickets.filter((t) => t.customer === name) || [],
    devices = d?.devices.filter((t) => t.customer === name) || [],
    documents = d?.documents.filter((t) => t.customer === name && t.status === "Принят" && !!t.finalFile) || [];
  const nav: NavGroup[] = [
    {
      label: "Мой бизнес",
      items: [
        { id: "dashboard", label: "Обзор", icon: "LayoutDashboard" },
        {
          id: "orders",
          label: "Мои заказы",
          icon: "ShoppingCart",
          count: orders.length,
        },
        { id: "devices", label: "Устройства", icon: "Monitor" },
        { id: "plans", label: "Финансы", icon: "Wallet" },
        {
          id: "documents",
          label: "Документация",
          icon: "FileText",
          count: documents.filter((x) => x.status !== "Принят").length,
        },
      ],
    },
    {
      label: "Помощь",
      items: [
        {
          id: "support",
          label: "Поддержка",
          icon: "Headphones",
          count: tickets.filter((t) => t.status !== "Закрыта").length,
        },
      ],
    },
  ];
  const titles: Record<string, [string, string]> = {
    dashboard: [
      "Мой бизнес",
      "Ваши заказы, оборудование и необходимые действия",
    ],
    profile: ["Профиль", "Ваши личные данные"],
    orders: ["Мои заказы", "Отслеживайте комплектацию, оплату и подключение"],
    devices: ["Мои устройства", "Цифровые паспорта оборудования"],
    locations: ["Торговые точки", "Оборудование по местам эксплуатации"],
    payments: ["Платёжные подключения", "Заявки и этапы активации"],
    plans: ["Финансы", "Покупки, тарифы и сроки обслуживания"],
    documents: ["Документация", "Итоговые документы клиента"],
    notifications: ["Уведомления", "Новые ответы и сроки обслуживания"],
    support: ["Поддержка", "Вопросы по покупке, подключению и работе"],
    repair: ["Сервис и ремонт", "История сервисного обслуживания"],
    knowledge: ["Документация", "Инструкции по работе с платформой"],
    settings: ["Настройки", "Уведомления и безопасность"],
  };
  const [page, setPage] = useSection(titles);
  const current = orders.find(
    (o) => o.stage !== "Завершён" && o.stage !== "Отменён",
  );
  const orderTable = (
    <Table
      columns={["Номер", "Решение", "Сумма", "Статус"]}
      rows={orders.map((o) => [
        <LinkButton key="id" onClick={() => setOrder(o)}>
          {o.id}
        </LinkButton>,
        o.product,
        money(o.amount),
        <Badge key="s">{o.stage}</Badge>,
      ])}
    />
  );
  return (
    <Shell
      active="/lk"
      nav={nav}
      page={page}
      onPage={(p) => {
        if (Object.hasOwn(titles, p)) setPage(p);
      }}
      title={titles[page][0]}
      subtitle={titles[page][1]}
      core={core}
      identity="Личный кабинет"
      accountItems={[{id: "profile", label: "Профиль", icon: "Users"}, {id: "settings", label: "Настройки", icon: "Settings"}]}
      notificationPage="notifications"
      notificationCount={(d?.profile?.notifyFiscal === false ? 0 : orders.filter(o=>d?.fiscalReminderIds?.includes(o.id)).length) + (d?.profile?.notifyReplies === false ? 0 : tickets.reduce((sum,t) => sum + Math.max(0, (t.messages ?? []).filter(m => m.author !== "Клиент").length - (t.customerReadCount ?? 0)),0))}
      actions={
        ["profile", "settings"].includes(page) ? undefined : <>
          <select
            aria-label="Демонстрационная организация"
            style={{ width: "auto", maxWidth: 220 }}
            value={name}
            onChange={(e) => setCustomer(e.target.value)}
          >
            {d?.customers.map((c) => (
              <option key={c.id}>{c.name}</option>
            ))}
          </select>
          <Button
            onClick={() =>
              ["support", "repair"].includes(page)
                ? setNewTicket(true)
                : setCheckout(true)
            }
          >
            {["support", "repair"].includes(page)
              ? "Новое обращение"
              : "Новый заказ"}
          </Button>
        </>
      }
    >
      {!d ? null : page === "dashboard" ? (
        <>
          <div className="two-col">
            <Card
              title="Текущий заказ"
              extra={
                <LinkButton onClick={() => setPage("orders")}>
                  Все заказы
                </LinkButton>
              }
            >
              {current ? (
                <>
                  <div className="row between">
                    <div>
                      <strong>{current.id}</strong>
                      <p className="muted small">{current.product}</p>
                    </div>
                    <Badge>{current.stage === "Комплектация" ? "Сборка и настройка" : current.stage}</Badge>
                  </div>
                  <div className="separator" />
                  <Progress
                    stages={stages.slice(0, -1)}
                    current={current.stage}
                  />
                  <Button variant="secondary" onClick={() => setOrder(current)}>
                    Детали заказа
                  </Button>
                </>
              ) : (
                <Empty text="Нет открытых заказов" />
              )}
            </Card>
            <div>
              <Card title="Требуются действия">
                {documents.length ? (
                  documents.map((x) => (
                    <div className="list-item" key={x.id}>
                      <a href={x.finalFile?.url} download={x.finalFile?.name}>{x.title}</a>
                      <div className="row between">
                        <span className="small muted">{x.orderId}</span>
                        <Badge>{x.status}</Badge>
                      </div>
                    </div>
                  ))
                ) : (
                  <Empty text="Нет ожидающих документов" />
                )}
              </Card>
              <Card
                title="Поддержка"
                extra={
                  <LinkButton onClick={() => setPage("support")}>
                    Все обращения
                  </LinkButton>
                }
              >
                {tickets.filter((t) => t.status !== "Закрыта").map((t) => (
                  <div className="list-item row between" key={t.id}>
                    <LinkButton onClick={() => { setTicket(t); setPage("support"); if ((t.messages ?? []).filter(m => m.author !== "Клиент").length > (t.customerReadCount ?? 0)) void core.mutate({type:"readTicket",id:t.id}); }}>
                      {t.subject}
                    </LinkButton>
                    <Badge>{t.status}</Badge>
                  </div>
                ))}
              </Card>
            </div>
          </div>
        </>
      ) : page === "notifications" ? (
        <Card title="Напоминания">{orders.filter(o=>d?.fiscalReminderIds?.includes(o.id)).map(o=><div className="list-item" key={o.id}><p>Замена ФН: {o.id} · {o.fiscalExpiresOn}</p><Button variant="secondary" onClick={()=>void core.mutate({type:"dismissFiscalReminder",id:o.id})}>Прочитано</Button></div>)}<Button onClick={()=>setPage("support")}>Ответы поддержки</Button></Card>
      ) : page === "profile" ? (
        <Profile core={core} />
      ) : page === "settings" ? (
        <CustomerSettings core={core} />
      ) : page === "orders" ? (
        <Card>{orderTable}</Card>
      ) : page === "devices" || page === "locations" ? (
        <div className="three-col">
          {devices.length ? (
            devices.map((dev) => (
              <Card key={dev.id}>
                <div className="device-card">
                  <div className="row between">
                    <div className="icon-tile">
                      <Icon name="Monitor" size={25} />
                    </div>
                    <Badge>{dev.status}</Badge>
                  </div>
                  <h3>{dev.model}</h3>
                  <div className="meta-grid">
                    {[
                      ["Серийный номер", dev.serial],
                      ["Торговая точка", dev.location],
                      ["Версия ПО", dev.version],
                      ["Гарантия", dev.warranty],
                    ].map(([k, v]) => (
                      <div key={k}>
                        <small>{k}</small>
                        <strong>{v}</strong>
                      </div>
                    ))}
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() => { setTopic(dev.model + " · " + dev.serial); setNewTicket(true); }}
                  >
                    Обращение по устройству
                  </Button>
                </div>
              </Card>
            ))
          ) : (
            <Empty text="Оборудование ещё не добавлено" />
          )}
        </div>
      ) : page === "documents" ? (
        <Card>
          <p className="muted">Окончательные чеки и договоры клиента.</p>
          <Table
            columns={["Документ", "Заказ", "Файл"]}
            rows={documents.map((x) => [
              x.title,
              x.orderId,
              <a key="file" href={x.finalFile?.url} download={x.finalFile?.name}>Скачать</a>,
            ])}
          />
        </Card>
      ) : page === "support" || page === "repair" ? (
        ticket ? <CustomerChat core={core} ticket={ticket} onClose={() => setTicket(null)} /> : <Card>
          <div className="row wrap" role="group" aria-label="Обращения">
            <Button variant={ticketTab === "active" ? "primary" : "secondary"} onClick={() => setTicketTab("active")}>Активные обращения</Button>
            <Button variant={ticketTab === "closed" ? "primary" : "secondary"} onClick={() => setTicketTab("closed")}>Завершённые</Button>
          </div>
          <Table
            columns={["Обращение", "Номер", "Категория", "Статус"]}
            rows={tickets
              .filter((t) => ticketTab === "closed" ? t.status === "Закрыта" : t.status !== "Закрыта")
              .map((t) => [
                <LinkButton key="t" onClick={() => { setTicket(t); setPage("support"); if ((t.messages ?? []).filter(m => m.author !== "Клиент").length > (t.customerReadCount ?? 0)) void core.mutate({type:"readTicket",id:t.id}); }}>
                  {t.subject}
                </LinkButton>,
                t.id,
                t.kind,
                <Badge key="s">{t.status}</Badge>,
              ])}
          />
          <div style={{ marginTop: 16 }}>
            <Button onClick={() => setNewTicket(true)}>
              Создать обращение
            </Button>
          </div>
        </Card>
      ) : page === "plans" ? (
        <Finance core={core} orders={orders} onReplacement={() => {setReplacement(true); setTopic("Замена фискального накопителя"); setNewTicket(true);}} />
      ) : page === "payments" ? (
        <Card title="Подключения">
          <div className="banner-note">
            Реальные банковские подключения не активированы. Статус отражает
            этап заказа.
          </div>
          {orderTable}
        </Card>
      ) : page === "knowledge" ? (
        <Card title="База знаний">
          {d.articles
            .filter((a) => a.kind === "docs" && a.status === "published")
            .map((a) => (
              <div className="list-item" key={a.id}>
                <a className="text-button" href={"/docs?article=" + a.id}>
                  {a.title}
                </a>
                <p className="small muted">{a.summary}</p>
              </div>
            ))}
        </Card>
      ) : (
        <Card title="Организация">
          <div className="meta-grid">
            <div>
              <small>Наименование</small>
              <strong>{name}</strong>
            </div>
            <div>
              <small>Город</small>
              <strong>{org?.city}</strong>
            </div>
            <div>
              <small>Email</small>
              <strong>{org?.email}</strong>
            </div>
          </div>
          <div className="banner-note">
            Переключение организаций демонстрирует интерфейс. Настоящие
            клиентские учётные записи и права ещё не подключены.
          </div>
        </Card>
      )}
      {checkout && <Checkout core={core} onClose={() => setCheckout(false)} />}
      {order && (
        <OrderDetail order={order} core={core} onClose={() => setOrder(null)} />
      )}

      {newTicket && (
        <TicketCreate
          core={core}
          selectedCustomer={name}
          customers={[name]}
          repair={page === "repair" || replacement}
          subject={topic}
          onClose={() => { setNewTicket(false); setTopic(""); setReplacement(false); }}
        />
      )}
    </Shell>
  );
}
