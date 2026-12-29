"use client";
import { PasswordPanel } from "../../packages/ui/password";
import { useState } from "react";
import type { Core } from "../../packages/api-client";
import { upload } from "../../packages/api-client";
import { customerReminderDays, reminderPeriods } from "../../packages/contracts/lifecycle";
import type { CustomerProfile, Ticket } from "../../packages/contracts";
import { Button, Card } from "../../packages/ui";

const empty: CustomerProfile = {
  fullName: "",
  birthDate: "",
  phone: "",
  email: "",
  telegram: "",
  max: "",
  company: "",
  notifyEmail: true,
};
export function Profile({ core }: { core: Core }) {
  const [profile, setProfile] = useState<CustomerProfile>(core.data?.profile ?? empty);
  const fields: [
    keyof Pick<CustomerProfile, "fullName" | "birthDate" | "phone" | "email" | "telegram" | "max" | "company">,
    string,
    string,
  ][] = [
    ["fullName", "ФИО", "text"],
    ["birthDate", "Дата рождения", "date"],
    ["phone", "Номер телефона", "tel"],
    ["email", "Почта", "email"],
    ["telegram", "Telegram", "text"],
    ["max", "Мессенджер MAX", "text"],
    ["company", "Название компании", "text"],
  ];
  return (
    <Card title="Личные данные">
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          await core.mutate({ type: "saveProfile", profile });
        }}
      >
        {fields.map(([key, label, type]) => (
          <label key={key}>
            {label}
            <input
              type={type}
              readOnly={key === "email"}
              value={profile[key]}
              onChange={(e) => setProfile({ ...profile, [key]: e.target.value })}
            />
          </label>
        ))}
        <Button type="submit" disabled={core.busy}>
          Сохранить
        </Button>
      </form>
    </Card>
  );
}
export function CustomerSettings({ core }: { core: Core }) {
  const [enabled, setEnabled] = useState(core.data?.profile?.notifyEmail ?? true);
  const [replies, setReplies] = useState(core.data?.profile?.notifyReplies ?? true);
  const [service, setService] = useState(core.data?.profile?.notifyService ?? true);
  const [fiscal, setFiscal] = useState(core.data?.profile?.notifyFiscal ?? true);
  const [warranty, setWarranty] = useState(core.data?.profile?.notifyWarranty ?? true);
  const [days, setDays] = useState(customerReminderDays(core.data?.profile));
  return (
    <>
      <Card title="Уведомления">
        <div className="stack">
          <label>
            <input type="checkbox" checked={replies} onChange={(e) => setReplies(e.target.checked)} /> Ответы на
            обращения
          </label>
          <label>
            <input type="checkbox" checked={fiscal} onChange={(e) => setFiscal(e.target.checked)} /> Напоминания о ФН
          </label>
          <label>
            <input type="checkbox" checked={warranty} onChange={(e) => setWarranty(e.target.checked)} /> Окончание
            гарантии
          </label>
          <label>
            <input type="checkbox" checked={service} onChange={(e) => setService(e.target.checked)} /> Сроки подписок,
            лицензий и ОФД
          </label>
          <label>
            Напоминать заранее
            <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
              {reminderPeriods.map((n) => (
                <option key={n} value={n}>
                  {n === 30 ? "За 1 месяц (30 дней)" : `За ${n} дней`}
                </option>
              ))}
            </select>
          </label>
          <label>
            <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /> Уведомления по
            электронной почте
          </label>
          <p className="muted">
            Напоминания появляются в личном кабинете. Отправка по электронной почте пока не подключена.
          </p>
          <Button
            disabled={core.busy}
            onClick={() =>
              void core.mutate({
                type: "saveProfile",
                profile: {
                  ...(core.data?.profile ?? empty),
                  notifyEmail: enabled,
                  notifyReplies: replies,
                  notifyFiscal: fiscal,
                  notifyService: service,
                  notifyWarranty: warranty,
                  serviceReminderDays: days,
                },
              })
            }
          >
            Сохранить
          </Button>
        </div>
      </Card>
      <Card title="Безопасность">
        <p>Дополнительный пароль защищает кабинет после входа.</p>
        <PasswordPanel onSuccess={() => void core.refresh()} />
      </Card>
    </>
  );
}
export function CustomerChat({ core, ticket, onClose }: { core: Core; ticket: Ticket; onClose: () => void }) {
  const current = core.data?.tickets.find((t) => t.id === ticket.id) ?? ticket;
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [rating, setRating] = useState(current.rating ?? 5);
  const [comment, setComment] = useState(current.ratingComment ?? "");
  const [sending, setSending] = useState(false);
  return (
    <Card
      title={`Обращение ${current.id}`}
      extra={
        <Button variant="secondary" onClick={onClose}>
          К списку
        </Button>
      }
    >
      <p>
        {current.kind} · {current.status}
      </p>
      <div className="banner-note">
        <strong>Вы</strong>
        <p>{current.message}</p>
      </div>
      {current.messages?.map((m) => (
        <div className="list-item" key={m.id}>
          <strong>{m.author}</strong>
          <p>{m.text}</p>
          {m.attachment && (
            <a href={m.attachment} target="_blank" rel="noreferrer">
              Открыть вложение
            </a>
          )}
        </div>
      ))}
      {current.status !== "Закрыта" ? (
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            setSending(true);
            try {
              const attachment = file ? (await upload(file)).url : "";
              const ok = await core.mutate({ type: "sendTicketMessage", id: current.id, text, attachment });
              if (ok) {
                setText("");
                setFile(null);
              }
            } catch (e) {
              setError(e instanceof Error ? e.message : "Не удалось загрузить файл");
            } finally {
              setSending(false);
            }
          }}
        >
          <label>
            Сообщение
            <textarea required value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <label>
            Прикрепить файл
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,.docx"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <Button type="submit" disabled={sending || core.busy}>
            Отправить
          </Button>
        </form>
      ) : (
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            await core.mutate({ type: "rateTicket", id: current.id, rating, comment });
          }}
        >
          <label>
            Оценка
            <select value={rating} onChange={(e) => setRating(Number(e.target.value))}>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label>
            Комментарий
            <textarea value={comment} onChange={(e) => setComment(e.target.value)} />
          </label>
          <Button type="submit">Сохранить оценку</Button>
        </form>
      )}
    </Card>
  );
}
