"use client";
import { useCore } from "../../packages/api-client";
import { money } from "../../packages/contracts";
import { Fragment, ReferenceFrame } from "./reference-frame";
import { reference } from "./reference-markup";
import "./cloud-reference.css";
export function Partners() {return <ReferenceFrame><Fragment html={reference.partners}/></ReferenceFrame>}
export function Cloud() {
  const core=useCore("website");
  return <ReferenceFrame><main className="paymob-cloud">
    <Fragment html={reference.cloudIntro}/>
    <section className="section section-white" id="cloud-plans"><div className="container"><div className="section-heading"><span className="section-kicker">Подписки</span><h2 className="section-title">Выберите возможности <em>по масштабу бизнеса</em></h2></div>
      <div className="pricing-grid">{core.data?.plans.map(p=><article className="price-plan" key={p.id}><h3>{p.name}</h3><p>{money(p.price)} / мес.</p><a className="button button-primary" href={"/?product=softpos&plan="+encodeURIComponent(p.id)+"#configure"}>Выбрать тариф</a></article>) || <p>{core.error || "Загрузка тарифов…"}</p>}</div>
    </div></section>
    <Fragment html={reference.cloudRest}/>
  </main></ReferenceFrame>;
}
