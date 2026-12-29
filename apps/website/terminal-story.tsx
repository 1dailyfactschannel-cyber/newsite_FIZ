import Image from "next/image";
import {
  CreditCard,
  ReceiptText,
  ShoppingBasket,
  SlidersHorizontal,
  FileCheck2,
  Settings2,
  Headset,
} from "lucide-react";
import { PageLink } from "../../packages/ui/navigation";
import "./terminal-story.css";

const capabilities = [
  {
    icon: ShoppingBasket,
    title: "Кассовая программа",
    description: "Выбирайте товары и оформляйте продажу на сенсорном экране.",
  },
  {
    icon: CreditCard,
    title: "Встроенный эквайринг",
    description: "Принимайте оплату банковскими картами на той же кассе. Банк и условия выбираете при заказе.",
  },
  {
    icon: ReceiptText,
    title: "Фискализация",
    description: "Формируйте чеки на кассе с фискальным накопителем и передачей данных через ОФД после регистрации.",
  },
];
const steps = [
  {
    icon: SlidersHorizontal,
    title: "Соберите комплект",
    description: "Касса, ФН, тариф, банк и услуги. Стоимость видна до отправки заявки.",
  },
  {
    icon: FileCheck2,
    title: "Оформите заказ",
    description: "Согласуйте условия с менеджером, оплатите заказ и подготовьте документы.",
  },
  {
    icon: Settings2,
    title: "Подготовьте кассу к работе",
    description: "Выберите доставку, настройку, регистрацию ККТ и обучение при заказе.",
  },
  {
    icon: Headset,
    title: "Работайте с поддержкой",
    description:
      "Следите за заказами, документами и сроком ФН в личном кабинете. Обращайтесь за помощью при необходимости.",
  },
];

export function TerminalStory() {
  return (
    <>
      <section className="premium-section terminal-benefits" id="advantages" aria-labelledby="terminal-benefits-title">
        <div className="premium-container">
          <div className="terminal-benefits-grid">
            <div className="terminal-benefits-copy">
              <h2 id="terminal-benefits-title">
                От выбора товара
                <br className="terminal-desktop-break" /> до чека — на одной кассе
              </h2>
              <p className="terminal-intro">
                ПЭЙМОБ-Ф объединяет три инструмента в одном корпусе. Меньше отдельных устройств на прилавке, а кассиру
                не нужно переключаться между ними.
              </p>
              <div className="terminal-capabilities">
                {capabilities.map(({ icon: Icon, title, description }) => (
                  <article key={title}>
                    <Icon aria-hidden="true" size={25} strokeWidth={1.6} />
                    <div>
                      <h3>{title}</h3>
                      <p>{description}</p>
                    </div>
                  </article>
                ))}
              </div>
              <PageLink className="premium-button outline" href="/catalog/pos3">
                Характеристики кассы
              </PageLink>
            </div>
            <div className="terminal-product-shot">
              <Image
                unoptimized
                src="/store/pos3.webp"
                alt="Визуализация кассы ПЭЙМОБ-Ф"
                width={1254}
                height={1254}
                loading="lazy"
              />
              <div className="terminal-shot-caption">
                <strong>ПЭЙМОБ-Ф</strong>
                <span>Онлайн-касса 3 в 1</span>
              </div>
            </div>
          </div>
          <div className="terminal-usecases">
            <h3>Для вашего формата бизнеса</h3>
            <p>
              Розничные магазины <span aria-hidden="true">·</span> Кафе и кофейни <span aria-hidden="true">·</span>{" "}
              Салоны и сфера услуг <span aria-hidden="true">·</span> Выездная торговля
            </p>
          </div>
        </div>
      </section>
      <section className="premium-section terminal-onboarding" id="service" aria-labelledby="terminal-onboarding-title">
        <div className="premium-container">
          <div className="terminal-onboarding-heading">
            <h2 id="terminal-onboarding-title">От заявки до первой продажи</h2>
            <p>
              Выберите, что нужно именно вашему бизнесу. Отследить заказ и получить поддержку можно в одном личном
              кабинете.
            </p>
          </div>
          <ol className="terminal-steps" id="process">
            {steps.map(({ icon: Icon, title, description }, i) => (
              <li key={title}>
                <div className="terminal-step-marker">
                  <Icon aria-hidden="true" strokeWidth={1.65} size={25} />
                  <span>Шаг {i + 1}</span>
                </div>
                <h3>{title}</h3>
                <p>{description}</p>
              </li>
            ))}
          </ol>
          <div className="terminal-onboarding-actions">
            <PageLink className="premium-button primary" href="#configure">
              Собрать комплект
            </PageLink>
            <PageLink className="premium-text-link" href="/lk">
              У меня уже есть заказ
            </PageLink>
          </div>
        </div>
      </section>
    </>
  );
}
