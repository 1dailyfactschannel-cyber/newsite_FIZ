"use client";
import { useState } from "react";
import { useSection } from "../../packages/ui/use-section";
import { useCore } from "../../packages/api-client";
import {
  money,
  stages,
  type Order,
  type Ticket,
  type Document,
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
  Stat,
  Table,
  type NavGroup,
} from "../../packages/ui";
import {
  Checkout,
  OrderDetail,
  TicketCreate,
  TicketDetail,
  DocumentDetail,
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
    [order, setOrder] = useState<Order | null>(null),
    [ticket, setTicket] = useState<Ticket | null>(null),
    [doc, setDoc] = useState<Document | null>(null),
    [checkout, setCheckout] = useState(false),
    [newTicket, setNewTicket] = useState(false);
  const target = customer || d?.orders.find((o) => o.id === initialOrder)?.customer || initialCustomer;
  const org = d?.customers.find((c) => c.name === target) || d?.customers[0];
  const name = org?.name || customer;
  const orders = d?.orders.filter((o) => o.customer === name) || [],
    tickets = d?.tickets.filter((t) => t.customer === name) || [],
    devices = d?.devices.filter((t) => t.customer === name) || [],
    documents = d?.documents.filter((t) => t.customer === name && (!t.form || d.orders.some(o => o.id === t.orderId && (o.payment === "Оплачено" || o.bankDocumentsIssued)))) || [];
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
        { id: "locations", label: "Торговые точки", icon: "Store" },
        { id: "payments", label: "Подключение платежей", icon: "CreditCard" },
        { id: "plans", label: "Тарифы и подписки", icon: "Wallet" },
        {
          id: "documents",
          label: "Документы",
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
        { id: "repair", label: "Сервис и ремонт", icon: "Wrench" },
        { id: "knowledge", label: "Документация", icon: "BookOpen" },
        { id: "settings", label: "Настройки", icon: "Settings" },
      ],
    },
  ];
  const titles: Record<string, [string, string]> = {
    dashboard: [
      "Мой бизнес",
      "Ваши заказы, оборудование и необходимые действия",
    ],
    orders: ["Мои заказы", "Отслеживайте комплектацию, оплату и подключение"],
    devices: ["Мои устройства", "Цифровые паспорта оборудования"],
    locations: ["Торговые точки", "Оборудование по местам эксплуатации"],
    payments: ["Платёжные подключения", "Заявки и этапы активации"],
    plans: ["Тарифы и подписки", "Условия по оформленным заказам"],
    documents: [
      "Мои документы",
      "Заполните сведения и направьте их на проверку",
    ],
    support: ["Поддержка", "Вопросы по покупке, подключению и работе"],
    repair: ["Сервис и ремонт", "История сервисного обслуживания"],
    knowledge: ["Документация", "Инструкции по работе с платформой"],
    settings: ["Настройки", "Сведения об организации"],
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
      actions={
        <>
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
          <div className="dashboard-welcome">
            <div>
              <h2>{name}</h2>
              <p>
                Добро пожаловать! Здесь собраны все процессы вашего бизнеса.
              </p>
            </div>
            <Button onClick={() => setNewTicket(true)}>
              Связаться с поддержкой
            </Button>
          </div>
          <div className="stat-grid">
            <Stat
              label="Заказы"
              value={orders.length}
              detail="Все оформленные заказы"
              icon="ShoppingCart"
            />
            <Stat
              label="Устройства"
              value={devices.length}
              detail={
                devices.filter((x) => x.status === "В сети").length +
                " в сети (демо)"
              }
              icon="Monitor"
            />
            <Stat
              label="Документы"
              value={documents.filter((x) => x.status !== "Принят").length}
              detail="Требуют внимания"
              icon="FileText"
            />
            <Stat
              label="Обращения"
              value={tickets.length}
              detail={
                tickets.filter((t) => t.status !== "Закрыта").length +
                " активных"
              }
              icon="Headphones"
            />
          </div>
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
                    <Badge>{current.stage}</Badge>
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
                      <LinkButton onClick={() => setDoc(x)}>
                        {x.title}
                      </LinkButton>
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
                {tickets.map((t) => (
                  <div className="list-item row between" key={t.id}>
                    <LinkButton onClick={() => setTicket(t)}>
                      {t.subject}
                    </LinkButton>
                    <Badge>{t.status}</Badge>
                  </div>
                ))}
              </Card>
            </div>
          </div>
        </>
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
          {orders.some(o => o.bank && o.payment !== "Оплачено" && !o.bankDocumentsIssued) && <div className="banner-note">Комплект документов выбранного банка появится здесь после подтверждения оплаты заказа. Документы можно прочитать и заполнить прямо в кабинете — скачивать файл для редактирования не нужно.</div>}
          <Table
            columns={["Документ", "Банк", "Заказ", "Статус", ""]}
            rows={documents.map((x) => [
              x.title,
              x.form?.bank.name || "—",
              x.orderId,
              <Badge key="b">{x.status}</Badge>,
              <Button key="b2" variant="secondary" onClick={() => setDoc(x)}>
                Открыть
              </Button>,
            ])}
          />
        </Card>
      ) : page === "support" || page === "repair" ? (
        <Card>
          <Table
            columns={["Обращение", "Номер", "Категория", "Статус"]}
            rows={tickets
              .filter((t) => page !== "repair" || t.kind === "Ремонт")
              .map((t) => [
                <LinkButton key="t" onClick={() => setTicket(t)}>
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
        <Card title="Тарифы в заказах">
          <Table
            columns={["Заказ", "Тариф", "Решение", "Статус"]}
            rows={orders.map((o) => [
              o.id,
              o.plan,
              o.product,
              <Badge key="s">{o.stage}</Badge>,
            ])}
          />
          <div className="banner-note">
            Автоматические списания и продления пока не подключены.
          </div>
        </Card>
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
      {doc && (
        <DocumentDetail doc={doc} core={core} onClose={() => setDoc(null)} />
      )}
      {ticket && (
        <TicketDetail
          ticket={ticket}
          core={core}
          onClose={() => setTicket(null)}
        />
      )}
      {newTicket && (
        <TicketCreate
          core={core}
          selectedCustomer={name}
          customers={[name]}
          repair={page === "repair"}
          subject={topic}
          onClose={() => { setNewTicket(false); setTopic(""); }}
        />
      )}
    </Shell>
  );
}
