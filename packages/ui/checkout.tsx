"use client";
import { useEffect, useRef, useState } from "react";
import type { Core } from "../api-client";
import { money } from "../contracts";
import { activeBankTemplates } from "../contracts/banking";
import {
  catalogItemActive,
  catalogQuoteResult,
  catalogRevision,
  isPriced,
  productPlans,
  publicBanks,
  publicExtras,
  publicProducts,
} from "../contracts/catalog";
import { allExtras, allProducts, physicalProduct, productPhoto } from "../contracts/catalog-items";
import { available, configure, isDrive } from "../contracts/configuration";
import { clearApplicationDraft, readApplicationDraft, saveApplicationDraft } from "./application-draft";
import { CheckoutSignIn } from "./checkout-sign-in";
import { Button, Feedback, Field, Loading, Modal } from "./index";
import { ProductLink } from "./product-link";
export function Checkout({
  core,
  onClose,
  operator = false,
  onCreated,
  initialColumn,
  initialProduct = "pos3",
  initialPlan = "",
  initialQuantity = 1,
  initialExtras,
  initialBank = "",
  photoDirectory = "/store",
  fixedProduct,
  resumePath = "/",
}: {
  core: Core;
  onClose?: () => void;
  operator?: boolean;
  initialColumn?: string;
  onCreated?: (id: string) => void;
  initialProduct?: string;
  initialPlan?: string;
  initialQuantity?: number;
  initialExtras?: string[];
  initialBank?: string;
  photoDirectory?: string;
  fixedProduct?: string;
  resumePath?: string;
}) {
  const [bankId, setBank] = useState(initialBank);
  const data = core.data;
  const banks = data ? publicBanks(data) : [];
  const bank = banks.find((b) => b.id === bankId);
  const [productId, setProduct] = useState(fixedProduct ?? initialProduct),
    [planId, setPlan] = useState(initialPlan),
    [quantity, setQuantity] = useState(initialQuantity),
    [selected, setSelected] = useState<string[]>(
      data
        ? configure(fixedProduct ?? initialProduct, initialExtras, data)
        : (initialExtras?.filter(
            (id) => !allExtras().some((e) => e.id === id) || available(fixedProduct ?? initialProduct, id),
          ) ?? configure(fixedProduct ?? initialProduct)),
    ),
    [customer, setCustomer] = useState(""),
    [email, setEmail] = useState(""),
    [phone, setPhone] = useState(""),
    [id, setId] = useState(""),
    [loginPrompt, setLoginPrompt] = useState(false),
    [successOpen, setSuccessOpen] = useState(false);
  const products = allProducts(data ?? undefined),
    extras = allExtras(data ?? undefined);
  const product = products.find((x) => x.id === productId) || products[0];
  const listedProducts = data ? publicProducts(data) : [];
  const listedExtras = data ? publicExtras(data) : [];
  const plans = data ? productPlans(data, productId) : [];
  const plan = plans.find((x) => x.id === planId);
  const revision = data ? catalogRevision(data) : 0;
  const valid = Number.isInteger(quantity) && quantity >= 1 && quantity <= 100;
  const result = data ? catalogQuoteResult(data, productId, quantity, selected) : undefined;
  const priced = !!result?.quote;
  const total = result?.quote?.amount ?? 0;
  const ready = !!data && valid && priced && !!bank && !!plan;
  const unavailableSelected = selected.filter(
    (id) => !listedExtras.some((e) => e.id === id && available(productId, e.id, data ?? undefined)),
  );
  const [catalogNotice, setCatalogNotice] = useState("");
  const lastRevision = useRef<number | null>(null);
  useEffect(() => {
    if (!data) return;
    if (lastRevision.current !== null && lastRevision.current !== revision)
      setCatalogNotice("Условия каталога обновлены. Проверьте комплект перед отправкой.");
    lastRevision.current = revision;
  }, [data, revision]);
  const showPrice = (id: string, multiplier = 1) =>
    data && catalogItemActive(data, id) && isPriced(data, id)
      ? money(data.pricing![id] * multiplier)
      : "Цена не задана";
  const resumeQuery = new URLSearchParams({
    product: productId,
    plan: planId,
    qty: String(quantity),
    extras: selected.join(","),
    bank: bankId,
  });
  const resume = resumePath + "?" + resumeQuery;
  const resumed = useRef(false),
    requestId = useRef("");
  // An explicit pre-login submit is resumed only in this tab, for the exact selected configuration.
  useEffect(() => {
    if (core.signedIn !== true || operator || onClose || resumed.current || !data) return;
    const draft = readApplicationDraft();
    if (!draft || draft.resume !== resume) return;
    resumed.current = true;
    requestId.current = draft.requestId;
    void (async () => {
      if (ready && bank && draft.catalogRevision === revision && draft.bankVersion === bank.version) {
        const result = await core.mutate(
          {
            type: "createOrder",
            requestId: draft.requestId,
            catalogRevision: revision,
            bankId: bank.id,
            bankVersion: bank.version,
            customer: draft.customer,
            email: draft.email,
            phone: draft.phone,
            productId,
            planId,
            quantity,
            extras: selected,
          },
          (message) => {
            if (/каталог|Условия банка/.test(message)) void core.refresh();
          },
        );
        if (result) {
          clearApplicationDraft();
          setId(result.id);
          setSuccessOpen(true);
          return;
        }
      }
      clearApplicationDraft();
      setCustomer(draft.customer);
      setEmail(draft.email);
      setPhone(draft.phone);
      setCatalogNotice("Проверьте актуальные условия и подтвердите отправку заявки.");
    })();
  }, [core, operator, onClose, data, ready, revision, bank, resume, productId, planId, quantity, selected]);
  const content = (
    <>
      {id ? (
        <div className="stack">
          <div className="notice success">Заказ {id} создан и передан в CRM</div>
          <p>
            Отслеживайте статус заявки в личном кабинете. Там же вы можете оплатить заказ онлайн или запросить счёт.
            Анкеты и документы появятся после оплаты.
          </p>
          <a className="btn primary" href={"/lk?order=" + encodeURIComponent(id) + "#orders"}>
            В личный кабинет
          </a>
        </div>
      ) : !core.data ? (
        <>
          <Feedback core={core} />
          {!core.error && <Loading />}
        </>
      ) : (
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!ready || !bank || !plan) return;
            if (core.signedIn === false) {
              saveApplicationDraft({
                resume,
                catalogRevision: revision,
                bankVersion: bank.version,
                requestId: requestId.current || (requestId.current = crypto.randomUUID()),
                customer,
                email,
                phone,
                created: Date.now(),
              });
              setLoginPrompt(true);
              return;
            }
            if (!core.signedIn) return;
            const r = await core.mutate(
              {
                type: "createOrder",
                requestId: requestId.current || (requestId.current = crypto.randomUUID()),
                source: operator ? "CRM" : undefined,
                initialColumn,
                bankId: bank!.id,
                bankVersion: bank!.version,
                catalogRevision: revision,
                customer,
                email,
                phone,
                productId,
                planId,
                quantity,
                extras: selected,
              },
              (message) => {
                if (/каталог|Условия банка/.test(message)) {
                  setCatalogNotice(message);
                  void core.refresh();
                }
              },
            );
            if (r) {
              clearApplicationDraft();
              setId(r.id);
              setSuccessOpen(true);
              onCreated?.(r.id);
            }
          }}
        >
          <div className="kit">
            <div className="stack">
              <div className="solution-grid">
                {listedProducts
                  .filter((p) => !fixedProduct || p.id === fixedProduct)
                  .map((p) => (
                    <div key={p.id} className="solution">
                      <label>
                        <input
                          type="radio"
                          name="product"
                          checked={productId === p.id}
                          onChange={() => {
                            setProduct(p.id);
                            if (data && !productPlans(data, p.id).some((t) => t.id === planId)) setPlan("");
                            setSelected(
                              configure(
                                p.id,
                                selected.concat(physicalProduct(p.id, data ?? undefined) ? ["fn", "ofd"] : []),
                                data ?? undefined,
                              ).filter((id) => !data || catalogItemActive(data, id)),
                            );
                          }}
                        />
                        <span
                          className="solution-photo"
                          role="img"
                          aria-label={p.name}
                          style={{
                            backgroundImage: p.photo ? "url(" + productPhoto(p, photoDirectory) + ")" : "none",
                          }}
                        />
                        <strong>{p.title}</strong>
                        <span>{p.name}</span>
                        <b>{showPrice(p.id)}</b>
                      </label>
                      <ProductLink product={p} query={"?" + resumeQuery} />
                    </div>
                  ))}
              </div>
              <p>{product.description}</p>
              {!listedProducts.some((p) => p.id === productId) && (
                <div className="notice">Выбранный продукт временно недоступен. Выберите другой продукт.</div>
              )}
              {unavailableSelected.length > 0 && (
                <div className="notice stack">
                  Некоторые выбранные услуги больше недоступны.
                  <Button
                    type="button"
                    onClick={() => setSelected(selected.filter((id) => !unavailableSelected.includes(id)))}
                  >
                    Убрать недоступные услуги
                  </Button>
                </div>
              )}
              <Field label="Количество">
                <input
                  type="number"
                  min="1"
                  max="100"
                  required
                  value={quantity || ""}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                />
              </Field>
              {physicalProduct(productId, data ?? undefined) && (
                <div className="stack">
                  <strong>Фискальный накопитель</strong>
                  <div className="fn-options">
                    {[...listedExtras.filter((x) => isDrive(x.id)), { id: "", name: "Свой ФН", price: 0 }].map((x) => (
                      <label key={x.id}>
                        <input
                          type="radio"
                          name="fn"
                          checked={(selected.find(isDrive) ?? "") === x.id}
                          onChange={() =>
                            setSelected([...selected.filter((id) => !isDrive(id)), ...(x.id ? [x.id] : [])])
                          }
                        />
                        {x.name}
                        <small>{x.id ? showPrice(x.id) : money(0)}</small>
                      </label>
                    ))}
                  </div>
                </div>
              )}
              <strong>Дополнительные услуги</strong>
              <div>
                {listedExtras
                  .filter((x) => !isDrive(x.id) && available(productId, x.id, data ?? undefined))
                  .map((x) => (
                    <label key={x.id} className="check-row">
                      <input
                        type="checkbox"
                        role="switch"
                        checked={selected.includes(x.id)}
                        onChange={(e) =>
                          setSelected(e.target.checked ? [...selected, x.id] : selected.filter((a) => a !== x.id))
                        }
                      />
                      <span>{x.name}</span>
                      <b>{showPrice(x.id)}</b>
                    </label>
                  ))}
              </div>
              <strong id={fixedProduct ? "plans" : undefined}>Тариф</strong>
              <div>
                {planId && !plan && <p className="notice">Выбранный тариф больше недоступен. Выберите другой.</p>}
                {plans.length === 0 && <p className="muted">Тарифы пока не опубликованы.</p>}
                {plans.map((p) => (
                  <label key={p.id} className="check-row">
                    <input type="radio" name="plan" checked={p.id === planId} onChange={() => setPlan(p.id)} />
                    <span>
                      {p.name}
                      <small className="muted">{p.description}</small>
                    </span>
                    <b>{money(p.price)}/мес.</b>
                  </label>
                ))}
              </div>
              <Field label="Банк для приёма платежей">
                <select
                  required
                  value={bankId}
                  onChange={(e) => {
                    setBank(e.target.value);
                  }}
                >
                  <option value="">{banks.length === 0 ? "Банки пока не подключены" : "Выберите банк"}</option>
                  {banks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} · {b.rate}
                    </option>
                  ))}
                </select>
              </Field>
              {bank && (
                <div className="banner-note">
                  <b>
                    {bank.rate} · {bank.settlement}
                  </b>
                  <p>{bank.terms}</p>Документы:{" "}
                  {data &&
                    activeBankTemplates(data, bankId)
                      .map((t) => t.title)
                      .join(", ")}
                  .
                </div>
              )}
            </div>
            <a className="mobile-cart" href="#order">
              Ваш заказ · {valid && priced ? money(total) : "Цена не задана"}
              {plan ? " + " + money(plan.price) + "/мес." : ""}
            </a>
            <aside id="order" className="order-summary stack" aria-label="Ваш заказ">
              <h3>Ваш заказ</h3>
              <Feedback core={core} />
              {catalogNotice && (
                <div className="notice" role="status">
                  {catalogNotice}
                </div>
              )}
              <div aria-live="polite" className="stack">
                <div className="row between">
                  <span>
                    {product.name} × {quantity}
                  </span>
                  <b>{showPrice(product.id, quantity)}</b>
                </div>
                {extras
                  .filter((x) => selected.includes(x.id))
                  .map((x) => (
                    <div key={x.id} className="row between">
                      <span>
                        {x.name}
                        {isDrive(x.id) && quantity > 1 ? " × " + quantity : ""}
                      </span>
                      <b>{showPrice(x.id, isDrive(x.id) ? quantity : 1)}</b>
                    </div>
                  ))}
                {physicalProduct(productId, data ?? undefined) && !selected.some(isDrive) && <span>Свой ФН</span>}
                <div>Банк · {bank ? bank.name + " · " + bank.rate : "Выберите банк"}</div>
                <div className="row between">
                  <span>Разово</span>
                  <strong>{priced ? money(total) : "Цена не задана"}</strong>
                </div>
                <div className="row between">
                  <span>{plan ? "Тариф «" + plan.name + "»" : "Тариф"}</span>
                  <b>{plan ? money(plan.price) + " / мес." : "Не выбран"}</b>
                </div>
              </div>
              <small>Услуги оплачиваются один раз за заказ.</small>
              {core.signedIn === false && (
                <div className="banner-note">
                  Для отправки заявки потребуется вход. Выбранная комплектация сохранится.
                </div>
              )}
              <>
                <Field label="Имя">
                  <input
                    required
                    value={customer}
                    onChange={(e) => setCustomer(e.target.value)}
                    autoComplete="given-name"
                    maxLength={200}
                  />
                </Field>
                <Field label="Номер телефона">
                  <input
                    type="tel"
                    required
                    autoComplete="tel"
                    maxLength={32}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </Field>
                <Field label="Электронная почта">
                  <input
                    type="email"
                    autoComplete="email"
                    maxLength={254}
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </Field>
                {operator &&
                  email &&
                  core.data?.orders.some((o) => o.email.toLowerCase() === email.trim().toLowerCase()) && (
                    <p className="banner-note">
                      В CRM уже есть заявки с этим email. Проверьте клиента перед созданием.
                    </p>
                  )}
                <div className="banner-note">Оплатить заказ онлайн или запросить счёт можно в личном кабинете.</div>
              </>
              <Button type="submit" disabled={core.busy || !ready || core.signedIn === null}>
                Отправить заявку
              </Button>
            </aside>
          </div>
        </form>
      )}
    </>
  );
  const signIn = loginPrompt && (
    <CheckoutSignIn
      resume={resume}
      onClose={() => {
        clearApplicationDraft();
        setLoginPrompt(false);
      }}
    />
  );
  if (!onClose)
    return (
      <>
        {content}
        {signIn}
        {successOpen && id && (
          <Modal title="Отслеживайте статус заявки в личном кабинете" onClose={() => setSuccessOpen(false)}>
            {content}
          </Modal>
        )}
      </>
    );
  return (
    <Modal wide={!id} title={id ? "Заявка оформлена" : "Конфигуратор"} onClose={onClose}>
      {content}
      {signIn}
    </Modal>
  );
}
