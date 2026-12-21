"use client";
import { type Core } from "../../packages/api-client";
import { shortDate } from "../../packages/contracts";
import { Checkout } from "../../packages/ui/order-tools";
import { Feedback, Loading } from "../../packages/ui";
import { Fragment, ProcessDetail, ReferenceFrame } from "./reference-frame";
import { reference } from "./reference-markup";
import "./store.css";

type Selection = { product: string; plan: string; quantity?: number; selected?: string[]; bankId?: string };
export function Home({ core, initialCheckout }: { core: Core; initialCheckout: Selection | null }) {
  const news=core.data?.articles.filter(a=>a.status==="published" && a.kind==="news").sort((a,b)=>b.updated.localeCompare(a.updated)).slice(0,6) || [];
  return <ReferenceFrame>
    <Fragment html={reference.hero}/>
    <Fragment html={reference.products}/>
    <Fragment html={reference.audience}/>
    <section className="sec th-paper" id="configure" style={{background:"var(--paper-2)"}}>
      <div className="container"><div className="sec-head"><h2>Соберите комплект <em>ПЭЙМОБ-Ф</em></h2><p>Выберите устройство, срок ФН, тариф, банк и услуги. Цены демонстрационные.</p></div>
        <div className="marketing reference-checkout">
          <Feedback core={core}/>
          <Checkout photoDirectory="/store" core={core} initialBank={initialCheckout?.bankId} initialProduct={initialCheckout?.product} initialPlan={initialCheckout?.plan} initialQuantity={initialCheckout?.quantity} initialExtras={initialCheckout?.selected}/>
        </div>
      </div>
    </section>
    <ProcessDetail/>
    <Fragment html={reference.plans}/>
    <Fragment html={reference.security}/>
    <section className="sec th-paper" id="news" style={{background:"var(--paper-2)"}}><div className="container">
      <div className="sec-head"><h2>Последние события <em>компании</em></h2><p>Пресс-центр PayMob: интеграции, сертификаты и выставки.</p></div>
      <div className="news-grid">{news.map(a=><article className="news-card" key={a.id}><div className="news-top"><span className="news-date">{shortDate(a.updated)}</span><h3>{a.title}</h3></div><p className="news-x">{a.summary}</p><a className="btn btn-ghost btn-s" href={"/news?article="+encodeURIComponent(a.id)}>Читать</a></article>)}</div>
      {!core.data && !core.error && <Loading/>}
      <a className="btn btn-ghost" href="/news" style={{marginTop:20}}>Все новости</a>
    </div></section>
    <Fragment html={reference.support}/>
  </ReferenceFrame>;
}
