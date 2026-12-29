"use client";
import { type Core } from "../../packages/api-client";
import { PageLink } from "../../packages/ui/navigation";
import { ReferenceFrame } from "./reference-frame";
import { ProductCarousel } from "./product-hero";
import { ProductPurchase } from "./product-purchase";
import { TerminalStory } from "./terminal-story";
import { type Selection } from "./checkout-selection";
import "./store.css";

export function Home({ core, initialCheckout }: { core: Core; initialCheckout: Selection | null }) {
  return (
    <ReferenceFrame>
      <main className="premium-home">
        <ProductCarousel />
        <TerminalStory />
        <ProductPurchase core={core} product="pos3" initialCheckout={initialCheckout} />
        <section className="premium-section" id="support">
          <div className="premium-container premium-service">
            <div>
              <h2>Есть вопросы?</h2>
              <p>Подберём решение под ваши задачи и поможем с подключением.</p>
              <PageLink className="premium-button primary" href="/lk#support">
                Связаться с поддержкой
              </PageLink>
            </div>
            <div className="premium-faq">
              <details>
                <summary>Что входит в устройство 3 в 1?</summary>
                <p>Онлайн-касса, банковский терминал и кассовая программа объединены в одном корпусе.</p>
              </details>
              <details>
                <summary>Входит ли фискальный накопитель в цену?</summary>
                <p>Фискальный накопитель выбирается отдельно в конфигураторе.</p>
              </details>
              <details>
                <summary>Можно ли выбрать банк?</summary>
                <p>Да, в конфигураторе можно посмотреть доступные условия банков.</p>
              </details>
            </div>
          </div>
        </section>
      </main>
    </ReferenceFrame>
  );
}
