"use client";
import { useState } from "react";
import { useSection } from "../../packages/ui/use-section";
import { useCore } from "../../packages/api-client";
import { type Ticket } from "../../packages/contracts";
import {
  Badge,
  Button,
  Card,
  Empty,
  LinkButton,
  Shell,
  Stat,
  Table,
  type NavGroup,
} from "../../packages/ui";
import { Engineers } from "../../packages/ui/engineers";
import { TicketDetail } from "../../packages/ui/order-tools";
export default function ServicePortal() {
  const core = useCore(),
    d = core.data;
  const [center, setCenter] = useState("sc1"),
    [ticket, setTicket] = useState<Ticket | null>(null);
  const partner = d?.partners.find((p) => p.id === center) || d?.partners[0],
    tickets = d?.tickets.filter((t) => t.partner === partner?.id) || [];
  const active = tickets.filter((t) => t.status !== "Закрыта");
  const nav: NavGroup[] = [
    {
      label: "Сервисный центр",
      items: [
        { id: "dashboard", label: "Обзор", icon: "LayoutDashboard" },
        {
          id: "requests",
          label: "Заявки",
          icon: "ClipboardList",
          count: active.length,
        },
        { id: "repairs", label: "Ремонты", icon: "Wrench" },
        { id: "engineers", label: "Инженеры", icon: "Users" },
        { id: "catalog", label: "Услуги и прайс", icon: "Package" },
        { id: "reports", label: "Отчёты", icon: "Activity" },
      ],
    },
    {
      label: "Организация",
      items: [
        { id: "documents", label: "Аккредитация", icon: "ShieldCheck" },
        { id: "knowledge", label: "Документация", icon: "BookOpen" },
        { id: "support", label: "Связь с производителем", icon: "Headphones" },
        { id: "settings", label: "Настройки", icon: "Settings" },
      ],
    },
  ];
  const title: Record<string, [string, string]> = {
    dashboard: ["Сервисный центр", "Заявки, ремонты и статус аккредитации"],
    requests: ["Заявки", "Назначенные вам обращения"],
    repairs: ["Ремонты", "Ход диагностики и ремонта"],
    engineers: ["Инженеры", "Сотрудники, расписание и открытые заявки"],
    catalog: ["Услуги и прайс", "Перечень услуг вашего центра"],
    reports: ["Отчётность", "Показатели по назначенным заявкам"],
    documents: ["Аккредитация", "Статус партнёрской программы"],
    knowledge: ["Документация", "Доступные инструкции"],
    support: [
      "Связь с производителем",
      "Передайте обращение производителю через карточку ремонта",
    ],
    settings: ["Настройки центра", "Сведения об организации"],
  };
  const [page, setPage] = useSection(title);
  const table = (list: Ticket[]) => (
    <Table
      columns={["Номер / тема", "Клиент", "Статус", "Инженер", "Приоритет", ""]}
      rows={list.map((t) => [
        <>
          <strong>{t.subject}</strong>
          <small>{t.id}</small>
        </>,
        t.customer,
        <Badge key="s">{t.status}</Badge>,
        d?.engineers.find((e) => e.id === t.engineerId)?.name || "Не назначен",
        t.priority,
        <Button variant="secondary" key="o" onClick={() => setTicket(t)}>
          Открыть
        </Button>,
      ])}
    />
  );
  return (
    <Shell
      active="/service"
      nav={nav}
      page={page}
      onPage={(p) => {
        if (Object.hasOwn(title, p)) setPage(p);
      }}
      title={title[page][0]}
      subtitle={title[page][1]}
      core={core}
      identity="Портал сервиса"
      actions={
        <select
          aria-label="Демонстрационный сервисный центр"
          style={{ width: "auto" }}
          value={partner?.id || center}
          onChange={(e) => setCenter(e.target.value)}
        >
          {d?.partners.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      }
    >
      {!d ? null : !partner ? (
        <Empty text="Нет зарегистрированных партнёров" />
      ) : page === "dashboard" ? (
        <>
          <div className="dashboard-welcome">
            <div>
              <h2>{partner.name}</h2>
              <p>
                {partner.city} · {partner.schedule}
              </p>
            </div>
            <Badge>{partner.status}</Badge>
          </div>
          <div className="stat-grid">
            <Stat
              label="Активные"
              value={active.length}
              detail="Назначенные обращения"
              icon="ClipboardList"
            />
            <Stat
              label="Диагностика"
              value={tickets.filter((t) => t.status === "Диагностика").length}
              detail="В работе у сервиса"
              icon="Wrench"
            />
            <Stat
              label="Готовые"
              value={tickets.filter((t) => t.status === "Готова").length}
              detail="Ожидают выдачи"
              icon="Package"
            />
            <Stat
              label="Закрытые"
              value={tickets.filter((t) => t.status === "Закрыта").length}
              detail="Завершено"
              icon="Activity"
            />
          </div>
          <Card
            title="Текущие заявки"
            extra={
              <LinkButton onClick={() => setPage("requests")}>
                Все заявки
              </LinkButton>
            }
          >
            {table(active)}
          </Card>
          <Card title="Информация о центре">
            <div className="meta-grid">
              <div>
                <small>Услуги</small>
                <strong>{partner.services}</strong>
              </div>
              <div>
                <small>Выезд</small>
                <strong>
                  {partner.fieldService ? "Доступен" : "Не предоставляется"}
                </strong>
              </div>
              <div>
                <small>Прайс</small>
                <strong>{partner.price}</strong>
              </div>
              <div>
                <small>Расписание</small>
                <strong>{partner.schedule}</strong>
              </div>
            </div>
          </Card>
        </>
      ) : page === "requests" || page === "repairs" || page === "support" ? (
        <Card>
          {page === "support" && (
            <div className="banner-note">
              В карточке выберите исполнителя «Производитель / служба поддержки»
              и сохраните. Заявка вернётся в главную админку.
            </div>
          )}
          {table(
            page === "repairs"
              ? tickets.filter((t) => t.kind === "Ремонт")
              : tickets,
          )}
        </Card>
      ) : page === "reports" ? (
        <>
          <div className="stat-grid">
            <Stat
              label="Всего"
              value={tickets.length}
              detail="Назначено центру"
              icon="ClipboardList"
            />
            <Stat
              label="Закрыто"
              value={tickets.filter((t) => t.status === "Закрыта").length}
              detail="По текущим статусам"
              icon="Activity"
            />
            <Stat
              label="Активно"
              value={active.length}
              detail="Открытые работы"
              icon="Wrench"
            />
          </div>
          <Card title="По статусам">
            {[
              "Новая",
              "В работе",
              "Диагностика",
              "Ожидает запчасти",
              "Готова",
              "Закрыта",
            ].map((s) => (
              <div className="bar-row" key={s}>
                <span>{s}</span>
                <div className="bar">
                  <span
                    style={{
                      width:
                        (tickets.filter((t) => t.status === s).length /
                          Math.max(1, tickets.length)) *
                          100 +
                        "%",
                    }}
                  />
                </div>
                <b>{tickets.filter((t) => t.status === s).length}</b>
              </div>
            ))}
          </Card>
        </>
      ) : page === "knowledge" ? (
        <Card>
          {d.articles
            .filter((a) => a.kind === "docs" && a.status === "published")
            .map((a) => (
              <div key={a.id} className="list-item">
                <a href={"/docs?article=" + a.id} className="text-button">
                  {a.title}
                </a>
              </div>
            ))}
        </Card>
      ) : page === "engineers" ? (
        <Engineers key={partner.id} core={core} partner={partner.id} />
      ) : (
        <Card title={partner.name}>
          <div className="stack">
            <Badge>{partner.status}</Badge>
            <div className="meta-grid">
              {[
                ["Город", partner.city],
                ["Адрес", partner.address],
                ["График", partner.schedule],
                ["Email", partner.email],
                ["Услуги", partner.services],
                ["Прайс", partner.price],
                ["Выездной инженер", partner.fieldService ? "Да" : "Нет"],
              ].map(([k, v]) => (
                <div key={k}>
                  <small>{k}</small>
                  <strong>{v}</strong>
                </div>
              ))}
            </div>
            <div className="banner-note">
              Информация управляется производителем в главной админке. Реальный
              договор, выставление счёта и учётные записи партнёров подключаются
              после демо-этапа.
            </div>
          </div>
        </Card>
      )}
      {ticket && (
        <TicketDetail
          ticket={ticket}
          core={core}
          onClose={() => setTicket(null)}
          editable
          service
        />
      )}
    </Shell>
  );
}
