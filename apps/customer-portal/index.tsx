"use client";
import { NotificationCenter } from "../../packages/ui/notification-center";
import { customerAlertEnabled, serviceLabels } from "../../packages/contracts/lifecycle";
import { useState, useEffect } from "react";
import { OrderForms, PendingForms, orderForms } from "./order-documents";
import { paymentStatusLabel } from "../../packages/contracts/payment";
import { InvoiceSummary } from "../../packages/ui/invoice-summary";
import { Finance } from "./finance";
import { Profile, CustomerSettings, CustomerChat } from "./customer-tools";
import { useSection } from "../../packages/ui/use-section";
import { CustomerCheckout } from "./customer-checkout";
import { useCore } from "../../packages/api-client";
import { money, stages, type Document, type Order, type Ticket } from "../../packages/contracts";
import { Badge, Button, Card, Empty, Icon, LinkButton, Progress, Shell, Table, type NavGroup } from "../../packages/ui";
import { OrderDetail, DocumentDetail, TicketCreate } from "../../packages/ui/order-tools";
export default function CustomerPortal({
  initialCustomer = "",
  initialOrder,
}: {
  initialCustomer?: string;
  initialOrder?: string;
}) {
  const core = useCore("customer"),
    d = core.data;
  const [topic, setTopic] = useState(""),
    [replacement, setReplacement] = useState(""),
    [ticketTab, setTicketTab] = useState<"active" | "closed">("active"),
    [order, setOrder] = useState<Order | null>(null),
    [form, setForm] = useState<Document | null>(null),
    [ticket, setTicket] = useState<Ticket | null>(null),
    [checkout, setCheckout] = useState(false),
    [newTicket, setNewTicket] = useState(false);
  const target = d?.orders.find((o) => o.id === initialOrder)?.customer || initialCustomer;
  const org = d?.customers.find((c) => c.name === target) || d?.customers[0];
  const name = org?.name || initialCustomer;
  // Core API has already projected records by authenticated ownership. Names are display labels.
  const orders = d?.orders || [],
    tickets = d?.tickets.filter((t) => t.customer === name) || [],
    devices = d?.devices.filter((t) => t.customer === name) || [],
    documents = d?.documents.filter((t) => t.status === "Принят" && !!t.finalFile) || [];
  const alerts = (d?.serviceAlerts ?? []).filter((a) => customerAlertEnabled(a.kind, d?.profile));
  const forms = orderForms(core, orders);
  const pendingCount = forms.filter((doc) => !["Принят", "На проверке"].includes(doc.status)).length;
  useEffect(() => {
    const timer = setInterval(() => {
      if (!core.busy && !form && !order) void core.refresh();
    }, 10000);
    return () => clearInterval(timer);
  }, [core, form, order]);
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
        { id: "forms", label: "На заполнение", icon: "FileText", count: pendingCount },
        { id: "devices", label: "Устройства", icon: "Monitor" },
        { id: "plans", label: "Финансы", icon: "Wallet" },
        {
          id: "documents",
          label: "Документация",
          icon: "FileText",
          count: documents.length,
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
  function openTicket(t: Ticket) {
    setTicket(t);
    setPage("support");
    if ((t.messages ?? []).filter((m) => m.author !== "Клиент").length > (t.customerReadCount ?? 0)) {
      void core.mutate({ type: "readTicket", id: t.id });
    }
  }
  const titles: Record<string, [string, string]> = {
    dashboard: ["Мой бизнес", "Ваши заказы, оборудование и необходимые действия"],
    profile: ["Профиль", "Ваши личные данные"],
    orders: ["Мои заказы", "Отслеживайте комплектацию, оплату и подключение"],
    devices: ["Мои устройства", "Цифровые паспорта оборудования"],
    locations: ["Торговые точки", "Оборудование по местам эксплуатации"],
    payments: ["Платёжные подключения", "Заявки и этапы активации"],
    plans: ["Финансы", "Покупки, тарифы и сроки обслуживания"],
    forms: ["На заполнение", "Анкеты и документы по текущим заказам"],
    documents: ["Документация", "Итоговые документы клиента"],
    notifications: ["Уведомления", "Новые ответы и сроки обслуживания"],
    support: ["Поддержка", "Вопросы по покупке, подключению и работе"],
    repair: ["Сервис и ремонт", "История сервисного обслуживания"],
    knowledge: ["Документация", "Инструкции по работе с платформой"],
    settings: ["Настройки", "Уведомления и безопасность"],
  };
  const [page, setPage] = useSection(titles);
  const current = orders.find((o) => o.stage !== "Завершён" && o.stage !== "Отменён");
  const orderTable = (
    <Table
      columns={["Номер", "Решение", "Сумма", "Статус", "Оплата"]}
      rows={orders.map((o) => [
        <LinkButton key="id" onClick={() => setOrder(o)}>
          {o.id}
        </LinkButton>,
        o.product,
        money(o.amount),
        <Badge key="s">{o.stage}</Badge>,
        <Badge key="p">{paymentStatusLabel(o, core.data ?? undefined)}</Badge>,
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
      accountItems={[
        { id: "profile", label: "Профиль", icon: "Users" },
        { id: "settings", label: "Настройки", icon: "Settings" },
      ]}
      notificationPage="notifications"
      notificationCount={
        d?.notificationCenter?.filter((n) => !n.read).length ??
        alerts.length +
          (d?.profile?.notifyReplies === false
            ? 0
            : tickets.reduce(
                (sum, t) =>
                  sum +
                  Math.max(
                    0,
                    (t.messages ?? []).filter((m) => m.author !== "Клиент").length - (t.customerReadCount ?? 0),
                  ),
                0,
              ))
      }
      actions={
        ["profile", "settings"].includes(page) ? undefined : (
          <>
            <Button onClick={() => (["support", "repair"].includes(page) ? setNewTicket(true) : setCheckout(true))}>
              {["support", "repair"].includes(page) ? "Новое обращение" : "Новый заказ"}
            </Button>
          </>
        )
      }
    >
      {!d ? null : page === "dashboard" ? (
        <>
          <div className="two-col">
            <Card title="Текущий заказ" extra={<LinkButton onClick={() => setPage("orders")}>Все заказы</LinkButton>}>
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
                  <Progress stages={stages.slice(0, -1)} current={current.stage} />
                  <Button variant="secondary" onClick={() => setOrder(current)}>
                    Детали заказа
                  </Button>
                  {current.payment !== "Оплачено" && (
                    <Button onClick={() => setPage("orders")}>Перейти к оплате</Button>
                  )}
                </>
              ) : (
                <Empty text="Нет открытых заказов" />
              )}
            </Card>
            <div>
              <Card title="Требуются действия">
                <PendingForms forms={forms} onOpen={setForm} />
                {pendingCount > 0 && (
                  <Button variant="secondary" onClick={() => setPage("forms")}>
                    Все документы на заполнение
                  </Button>
                )}
              </Card>
              <Card title="Поддержка" extra={<LinkButton onClick={() => setPage("support")}>Все обращения</LinkButton>}>
                {tickets
                  .filter((t) => t.status !== "Закрыта")
                  .map((t) => (
                    <div className="list-item row between" key={t.id}>
                      <LinkButton onClick={() => openTicket(t)}>{t.subject}</LinkButton>
                      <Badge>{t.status}</Badge>
                    </div>
                  ))}
              </Card>
            </div>
          </div>
        </>
      ) : page === "notifications" ? (
        d?.notificationCenter ? (
          <NotificationCenter core={core} role="customer" />
        ) : (
          <Card title="Напоминания">
            {alerts.map((a) => (
              <div className="list-item" key={a.orderId + a.kind + a.date}>
                <p>
                  {serviceLabels[a.kind]}: {a.orderId} · {a.date} ·{" "}
                  {a.daysLeft < 0 ? "Просрочено на " + -a.daysLeft + " дн." : "Осталось " + a.daysLeft + " дн."}
                </p>
                <Button
                  variant="secondary"
                  onClick={() =>
                    void core.mutate({ type: "dismissServiceReminder", id: a.orderId, kind: a.kind, date: a.date })
                  }
                >
                  Прочитано
                </Button>
              </div>
            ))}
            {!alerts.length && <p className="muted">Нет новых напоминаний</p>}
            <Button onClick={() => setPage("support")}>Ответы поддержки</Button>
          </Card>
        )
      ) : page === "profile" ? (
        <Profile core={core} />
      ) : page === "settings" ? (
        <CustomerSettings core={core} />
      ) : page === "orders" ? (
        <>
          <Card>{orderTable}</Card>
          {orders.some((o) => o.shipmentTracking?.length) && (
            <Card title="Доставка">
              <Table
                columns={["Заказ", "Перевозчик", "Трек-номер", "Статус", "Ожидается"]}
                rows={orders.flatMap((o) =>
                  (o.shipmentTracking ?? []).map((t) => [
                    o.id,
                    t.carrier || "—",
                    t.trackingNumber || "—",
                    t.status,
                    t.expectedOn || "—",
                  ]),
                )}
              />
            </Card>
          )}
          {orders
            .filter(
              (o) =>
                o.stage !== "Отменён" &&
                (o.payment !== "Оплачено" || o.paymentMethod || d.ops?.invoices.some((i) => i.order === o.id)),
            )
            .map((o) => (
              <InvoiceSummary key={o.id} core={core} order={o} />
            ))}
        </>
      ) : page === "forms" ? (
        <OrderForms forms={forms} onOpen={setForm} />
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
                      [
                        "Гарантия",
                        dev.warranty ||
                          (!dev.returnedAt ? orders.find((o) => o.id === dev.orderId)?.warrantyExpiresOn : "") ||
                          "Не задано",
                      ],
                    ].map(([k, v]) => (
                      <div key={k}>
                        <small>{k}</small>
                        <strong>{v}</strong>
                      </div>
                    ))}
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setTopic(dev.model + " · " + dev.serial);
                      setNewTicket(true);
                    }}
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
          <p className="muted">Постоянный архив договоров, чеков, соглашений и документов об оказании услуг.</p>
          <Table
            columns={["Документ", "Заказ", "Дата", "Файл"]}
            rows={documents.map((x) => [
              x.title,
              x.orderId,
              new Date(x.updated).toLocaleDateString("ru-RU"),
              <a key="file" href={x.finalFile?.url + "?role=customer"} download={x.finalFile?.name}>
                Скачать
              </a>,
            ])}
          />
        </Card>
      ) : page === "support" || page === "repair" ? (
        ticket ? (
          <CustomerChat core={core} ticket={ticket} onClose={() => setTicket(null)} />
        ) : (
          <Card>
            <div className="row wrap" role="group" aria-label="Обращения">
              <Button variant={ticketTab === "active" ? "primary" : "secondary"} onClick={() => setTicketTab("active")}>
                Активные обращения
              </Button>
              <Button variant={ticketTab === "closed" ? "primary" : "secondary"} onClick={() => setTicketTab("closed")}>
                Завершённые
              </Button>
            </div>
            <Table
              columns={["Обращение", "Номер", "Категория", "Статус"]}
              rows={tickets
                .filter((t) => (ticketTab === "closed" ? t.status === "Закрыта" : t.status !== "Закрыта"))
                .map((t) => [
                  <LinkButton key="t" onClick={() => openTicket(t)}>
                    {t.subject}
                  </LinkButton>,
                  t.id,
                  t.kind,
                  <Badge key="s">{t.status}</Badge>,
                ])}
            />
            <div style={{ marginTop: 16 }}>
              <Button onClick={() => setNewTicket(true)}>Создать обращение</Button>
            </div>
          </Card>
        )
      ) : page === "plans" ? (
        <Finance
          core={core}
          orders={orders}
          onSettings={() => setPage("settings")}
          onReplacement={(id) => {
            setReplacement(id);
            setTopic("Замена фискального накопителя");
            setNewTicket(true);
          }}
        />
      ) : page === "payments" ? (
        <Card title="Подключения">
          <div className="banner-note">
            Реальные банковские подключения не активированы. Статус отражает этап заказа.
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
        </Card>
      )}
      {checkout && <CustomerCheckout onClose={() => setCheckout(false)} onCreated={() => void core.refresh()} />}
      {order && <OrderDetail order={order} core={core} onClose={() => setOrder(null)} />}

      {form && forms.some((d) => d.id === form.id) && (
        <DocumentDetail doc={form} core={core} onClose={() => setForm(null)} />
      )}
      {newTicket && (
        <TicketCreate
          core={core}
          selectedCustomer={orders.find((o) => o.id === replacement)?.customer || name}
          customers={[orders.find((o) => o.id === replacement)?.customer || name]}
          initialOrder={replacement}
          repair={page === "repair" || !!replacement}
          subject={topic}
          onClose={() => {
            setNewTicket(false);
            setTopic("");
            setReplacement("");
          }}
        />
      )}
    </Shell>
  );
}
