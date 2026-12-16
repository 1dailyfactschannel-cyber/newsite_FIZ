"use client";
import { BankDocument } from "./bank-document";
import { useState } from "react";
import {
  extras,
  products,
  money,
  stages,
  ticketStages,
  ticketKinds,
  shortDate,
  type Order,
  type Ticket,
  type Document,
} from "../contracts";
import { SignInLink } from "./navigation";
import type { Core } from "../api-client";
import {
  Badge,
  Button,
  Field,
  Modal,
  Timeline,
  Progress,
  Card,
  Feedback,
} from "./index";
export function Checkout({
  core,
  onClose,
  initialProduct = "pos3",
  initialPlan = "business",
  initialQuantity = 1,
  initialExtras,
  initialBank = "",
}: {
  core: Core;
  onClose: () => void;
  initialProduct?: string;
  initialPlan?: string;
  initialQuantity?: number;
  initialExtras?: string[];
  initialBank?: string;
}) {
  const [bankId, setBank] = useState(initialBank);
  const bank = core.data?.banks.find(b => b.id === bankId && b.active);
  const [productId, setProduct] = useState(initialProduct),
    [planId, setPlan] = useState(initialPlan),
    [quantity, setQuantity] = useState(initialQuantity),
    [selected, setSelected] = useState<string[]>(
      initialExtras ?? (initialProduct === "pos3" ? extras.map((x) => x.id) : []),
    ),
    [customer, setCustomer] = useState(""),
    [email, setEmail] = useState(""),
    [city, setCity] = useState(""),
    [step, setStep] = useState(initialExtras ? 2 : 1),
    [id, setId] = useState("");
  const product = products.find((x) => x.id === productId) || products[0];
  const plan = core.data?.plans.find((x) => x.id === planId);
  const resume = "/?" + new URLSearchParams({
    product: productId, plan: planId, qty: String(quantity), extras: selected.join(","), bank: bankId,
  });
  const total =
    product.price * quantity +
    extras
      .filter((x) => selected.includes(x.id))
      .reduce((a, b) => a + b.price, 0);
  return (
    <Modal
      title={id ? "Заявка оформлена" : "Подобрать решение"}
      onClose={onClose}
    >
      <Feedback core={core} />
      {id ? (
        <div className="stack">
          <div className="notice success">
            Заказ {id} создан и передан в CRM
          </div>
          <p>
            В личном кабинете можно следить за статусом заказа. Комплект выбранного банка появится после подтверждения оплаты.
          </p>
          <a
            className="btn primary"
            href={"/lk?order=" + encodeURIComponent(id) + "#orders"}
          >
            В личный кабинет
          </a>
        </div>
      ) : (
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!bank) return;
            if (step === 1) {
              setStep(2);
              return;
            }
            if (!core.signedIn || !plan) return;
            const r = await core.mutate({
              type: "createOrder", bankId: bank!.id, bankVersion: bank!.version,
              customer,
              email,
              city,
              productId,
              planId,
              quantity,
              extras: selected,
            });
            if (r) setId(r.id);
          }}
        >
          <div className="tabs">
            <button
              className={step === 1 ? "active" : ""}
              type="button"
              onClick={() => setStep(1)}
            >
              1. Комплектация
            </button>
            <button
              type="button"
              className={step === 2 ? "active" : ""}
              onClick={() => { if (bank) setStep(2); }}
            >
              2. Данные клиента
            </button>
          </div>
          <Field label="Банк для приёма платежей">
            <select required value={bankId} onChange={e => { setBank(e.target.value); setStep(1); }}>
              <option value="">Выберите банк</option>
              {core.data?.banks.filter(b => b.active).map(b => <option key={b.id} value={b.id}>{b.name} · {b.rate}</option>)}
            </select>
          </Field>
          {bank && <div className="banner-note"><b>{bank.rate} · {bank.settlement}</b><p>{bank.terms}</p>Документы: {core.data?.bankTemplates.filter(t => t.active && t.bankId === bankId).map(t => t.title).join(", ")}.</div>}
          {step === 1 ? (
            <>
              <Field label="Решение">
                <select
                  value={productId}
                  onChange={(e) => {
                    setProduct(e.target.value);
                    if (e.target.value !== "pos3") setSelected([]);
                  }}
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {money(p.price)}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="form-grid">
                <Field label="Количество">
                  <input
                    type="number"
                    min="1"
                    max="100"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                  />
                </Field>
                <Field label="Тариф">
                  <select
                    required
                    value={planId}
                    onChange={(e) => setPlan(e.target.value)}
                  >
                    {core.data?.plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · {money(p.price)}/мес
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <strong>Дополнительные услуги</strong>
              {extras.map((x) => (
                <label key={x.id} className="check-row">
                  <input
                    type="checkbox"
                    checked={selected.includes(x.id)}
                    onChange={(e) =>
                      setSelected(
                        e.target.checked
                          ? [...selected, x.id]
                          : selected.filter((a) => a !== x.id),
                      )
                    }
                  />
                  <span>{x.name}</span>
                  <b>{money(x.price)}</b>
                </label>
              ))}
            </>
          ) : core.signedIn === false ? (
            <div className="banner-note">
              Войдите, чтобы оформить демо-заказ и отслеживать его в кабинете. Выбранная комплектация сохранится.
            </div>
          ) : (
            <>
              <Field label="Организация или ИП">
                <input
                  required
                  value={customer}
                  onChange={(e) => setCustomer(e.target.value)}
                  placeholder="ООО «Мой бизнес»"
                />
              </Field>
              <Field label="Email (только тестовый адрес)">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="demo@example.test"
                />
              </Field>
              <Field label="Город">
                <input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Москва"
                />
              </Field>
              <div className="banner-note">
                Демонстрационная заявка. Реальная отправка кода на email, оплата
                и доставка не подключены. Используйте вымышленные данные.
              </div>
            </>
          )}
          <div className="order-summary">
            <div className="row between">
              <span>Разово</span>
              <strong>{money(total)}</strong>
            </div>
            <div className="row between">
              <span>Тариф {plan?.name}</span>
              <b>{money(plan?.price || 0)} / мес.</b>
            </div>
          </div>
          <div className="form-actions">
            <Button
              variant="secondary"
              onClick={step === 2 ? () => setStep(1) : onClose}
            >
              {step === 2 ? "Назад" : "Отмена"}
            </Button>
            {step === 2 && core.signedIn === false ? (
              <SignInLink next={resume} />
            ) : (
              <Button type="submit" disabled={core.busy || !plan || !bank}>
                {step === 1 ? "Продолжить" : "Создать демо-заказ"}
              </Button>
            )}
          </div>
        </form>
      )}
    </Modal>
  );
}
export function OrderDetail({
  order,
  core,
  onClose,
  admin = false,
}: {
  order: Order;
  core: Core;
  onClose: () => void;
  admin?: boolean;
}) {
  const current = core.data?.orders.find((x) => x.id === order.id) || order;
  const [docTitle, setDocTitle] = useState(""),
    [docNotes, setDocNotes] = useState("");
  const i = stages.indexOf(current.stage);
  return (
    <Modal title={current.id + " · " + current.customer} onClose={onClose} wide>
      <Feedback core={core} />
      <div className="two-col">
        <div className="stack">
          <div className="row between">
            <Badge>{current.stage}</Badge>
            <strong style={{ fontSize: 25 }}>{money(current.amount)}</strong>
          </div>
          <div className="meta-grid">
            {[
              ["Решение", current.product],
              ["Количество", current.quantity],
              ["Тариф", current.plan],
              ["Клиент", current.customer],
              ["Банк", current.bank?.name || "Не выбран (старый заказ)"],
              ["Email", current.email],
              ["Город", current.city],
              ["Оплата", current.payment],
              ["Менеджер", current.manager],
              ["Создан", shortDate(current.created)],
              ["Услуги", current.services || "—"],
            ].map(([k, v]) => (
              <div key={k}>
                <small>{k}</small>
                <strong>{v}</strong>
              </div>
            ))}
          </div>
          {current.bank && <p className="banner-note">{current.payment === "Оплачено" ? "Комплект банка доступен для заполнения в кабинете." : "Комплект банка станет доступен после подтверждения оплаты."}</p>}
          {current.bank && <a className="btn secondary" href={(admin ? "/admin" : "/lk?order=" + encodeURIComponent(current.id)) + "#documents"}>Документы банка {current.bank.name}</a>}
          {admin && (
            <>
              <div className="separator" />
              <Field label="Статус оплаты (демо)">
                <select
                  value={current.payment}
                  onChange={(e) =>
                    void core.mutate({
                      type: "updatePayment",
                      id: current.id,
                      payment: e.target.value,
                    })
                  }
                >
                  <option>Не оплачено</option>
                  <option>Оплачено</option>
                  <option>Возврат</option>
                </select>
              </Field>
              <div className="row wrap">
                <Button
                  variant="secondary"
                  disabled={core.busy || i <= 0 || i >= stages.length - 2}
                  onClick={() =>
                    void core.mutate({
                      type: "moveOrder",
                      id: current.id,
                      stage: stages[i - 1],
                    })
                  }
                >
                  Предыдущий этап
                </Button>
                <Button
                  disabled={core.busy || i >= stages.length - 2}
                  onClick={() =>
                    void core.mutate({
                      type: "moveOrder",
                      id: current.id,
                      stage: stages[i + 1],
                    })
                  }
                >
                  Следующий этап
                </Button>
              </div>
              <form
                className="stack"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (
                    await core.mutate({
                      type: "createDocument",
                      orderId: current.id,
                      title: docTitle,
                      notes: docNotes,
                    })
                  ) {
                    setDocTitle("");
                    setDocNotes("");
                  }
                }}
              >
                <strong>Направить документ клиенту</strong>
                <input
                  aria-label="Название документа"
                  required
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="Название документа"
                />
                <textarea
                  aria-label="Инструкция"
                  value={docNotes}
                  onChange={(e) => setDocNotes(e.target.value)}
                  placeholder="Что необходимо заполнить"
                />
                <Button type="submit" disabled={core.busy}>
                  Отправить
                </Button>
              </form>
            </>
          )}
        </div>
        <div>
          <Card title="Этапы заказа">
            <Progress stages={stages.slice(0, -1)} current={current.stage} />
          </Card>
        </div>
      </div>
      <h3 className="section-title">История</h3>
      <Timeline history={current.history} />
    </Modal>
  );
}
export function TicketCreate({
  core,
  customers,
  onClose,
  selectedCustomer,
  repair = false,
  subject = "",
}: {
  core: Core;
  customers: string[];
  onClose: () => void;
  selectedCustomer?: string;
  repair?: boolean;
  subject?: string;
}) {
  const [customer, setCustomer] = useState(
    selectedCustomer || customers[0] || "",
  ),
    [orderId, setOrder] = useState(""),
    [topic, setSubject] = useState(subject),
    [kind, setKind] = useState<(typeof ticketKinds)[number]>(
      repair ? "Ремонт" : "Техническая поддержка",
    ),
    [message, setMessage] = useState("");
  return (
    <Modal title="Новое обращение" onClose={onClose}>
      <Feedback core={core} />
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await core.mutate({
              type: "createTicket",
              customer,
              orderId,
              subject: topic,
              kind,
              message,
            })
          )
            onClose();
        }}
      >
        <Field label="Клиент">
          <select
            value={customer}
            disabled={!!selectedCustomer}
            onChange={(e) => {
              setCustomer(e.target.value);
              setOrder("");
            }}
          >
            {customers.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Заказ">
          <select value={orderId} onChange={(e) => setOrder(e.target.value)}>
            <option value="">Не связан с заказом</option>
            {core.data?.orders
              .filter((o) => o.customer === customer)
              .map((o) => (
                <option key={o.id} value={o.id}>
                  {o.id} — {o.product}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Категория">
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as typeof kind)}
          >
            {ticketKinds.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </Field>
        <Field label="Тема">
          <input
            required
            value={topic}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Кратко опишите вопрос"
          />
        </Field>
        <Field label="Описание">
          <textarea
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Подробности обращения"
          />
        </Field>
        <div className="form-actions">
          <Button variant="secondary" onClick={onClose}>
            Отмена
          </Button>
          <Button type="submit" disabled={core.busy || !customer}>
            Отправить обращение
          </Button>
        </div>
      </form>
    </Modal>
  );
}
export function TicketDetail({
  ticket,
  core,
  onClose,
  editable = false,
  service = false,
}: {
  ticket: Ticket;
  core: Core;
  onClose: () => void;
  editable?: boolean;
  service?: boolean;
}) {
  const current = core.data?.tickets.find((x) => x.id === ticket.id) || ticket;
  const [status, setStatus] = useState(current.status),
    [partner, setPartner] = useState(current.partner),
    [engineerId, setEngineer] = useState(current.engineerId || ""),
    [message, setMessage] = useState("");
  return (
    <Modal title={current.id + " · " + current.subject} onClose={onClose}>
      <Feedback core={core} />
      <div className="stack">
        <div className="row wrap">
          <Badge>{current.status}</Badge>
          <Badge>{current.priority}</Badge>
          <span className="muted">{current.kind}</span>
        </div>
        <p>
          <strong>{current.customer}</strong> ·{" "}
          {current.orderId || "Без заказа"}
        </p>
        <div className="banner-note">{current.message}</div>
        {editable && (
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await core.mutate({
                  type: "updateTicket",
                  id: current.id,
                  status,
                  partner,
                  engineerId,
                  message,
                })
              ) {
                setMessage("");
                if (service && !partner) onClose();
              }
            }}
          >
            <Field label="Статус">
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as typeof status)}
              >
                {ticketStages.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
            <Field label={service ? "Исполнитель" : "Сервисный центр"}>
              <select
                value={partner}
                onChange={(e) => { setPartner(e.target.value); setEngineer(""); }}
              >
                <option value="">Производитель / служба поддержки</option>
                {core.data?.partners
                  .filter(
                    (p) =>
                      p.status === "Аккредитован" &&
                      (!service || p.id === current.partner),
                  )
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </Field>
            {partner && (
              <Field label="Инженер">
                <select value={engineerId} onChange={(e) => setEngineer(e.target.value)}>
                  <option value="">Не назначен</option>
                  {core.data?.engineers.filter((e) => e.partner === partner && e.active)
                    .map((e) => <option key={e.id} value={e.id}>{e.name} · {e.specialty}</option>)}
                </select>
              </Field>
            )}
            <Field label="Комментарий к обращению">
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Напишите результат диагностики или ответ"
              />
            </Field>
            <div className="form-actions">
              <Button type="submit" disabled={core.busy}>
                Сохранить
              </Button>
            </div>
          </form>
        )}
        <h3 className="section-title">История</h3>
        <Timeline history={current.history} />
      </div>
    </Modal>
  );
}
function LegacyDocumentDetail({
  doc,
  core,
  onClose,
  admin = false,
}: {
  doc: Document;
  core: Core;
  onClose: () => void;
  admin?: boolean;
}) {
  const d = core.data?.documents.find((x) => x.id === doc.id) || doc;
  const [notes, setNotes] = useState(d.notes),
    [status, setStatus] = useState(d.status);
  return (
    <Modal title={d.title} onClose={onClose}>
      <Feedback core={core} />
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await core.mutate({
              type: "updateDocument",
              id: d.id,
              status: admin ? status : "На проверке",
              notes,
              fileName: d.fileName,
            })
          )
            onClose();
        }}
      >
        <div className="row between">
          <span>
            {d.id} · {d.orderId}
          </span>
          <Badge>{d.status}</Badge>
        </div>
        <Field
          label={
            admin ? "Комментарий и сведения" : "Заполните сведения / ответ"
          }
        >
          <textarea
            required
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Field>
        {admin && (
          <Field label="Статус проверки">
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              {[
                "Ожидает заполнения",
                "На проверке",
                "На доработке",
                "Принят",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </Field>
        )}
        <div className="banner-note">
          На демостенде передаются текстовые сведения. Подписание и загрузка
          юридических файлов будут подключены отдельно.
        </div>
        <div className="form-actions">
          <Button type="submit" disabled={core.busy}>
            {admin ? "Сохранить" : "Отправить на проверку"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function DocumentDetail(props: { doc: Document; core: Core; onClose: () => void; admin?: boolean }) {
  const doc = props.core.data?.documents.find(d => d.id === props.doc.id) || props.doc;
  return doc.form ? <BankDocument {...props} doc={doc} key={doc.id + ":" + doc.form.revision} /> : <LegacyDocumentDetail {...props} />;
}
