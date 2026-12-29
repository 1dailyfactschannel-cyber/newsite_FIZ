import "./store.css";
import { PageLink } from "../../packages/ui/navigation";
import Image from "next/image";
import { ReferenceFrame } from "./reference-frame";
import { products } from "../../packages/contracts";
import { productPath } from "./checkout-selection";
import { configure } from "../../packages/contracts/configuration";

const specs = {
  pos3: [
    ["Формат", "Касса, терминал и кассовое ПО в одном корпусе"],
    ["Платформа", "Android"],
    ["Фискализация", "На устройстве, ФН на 15 или 36 месяцев"],
    ["Сценарии", "Торговая точка, кафе, выездная продажа"],
  ],
  softpos: [
    ["Формат", "Лицензия на приложение, телефон в комплект не входит"],
    ["Платформа", "Совместимый Android-смартфон с NFC"],
    ["Фискализация", "Чек формируется на облачной кассе"],
    ["Сценарии", "Курьерская доставка, услуги на выезде"],
  ],
};
function cartUrl(id: string, selection: string) {
  const query = new URLSearchParams(selection);
  const same = query.get("product") === id;
  const options = query.get("extras")?.split(",");
  query.set("product",id);
  query.set("plan",query.get("plan") || "");
  query.set("extras", configure(id, same ? options : undefined).join(","));
  return productPath(id) + "?" + query + "#configure";
}
export function Catalog({focus,selection=""}:{focus?:string;selection?:string}) {
  return <ReferenceFrame><div className="marketing reference-inner">
    <main className="site-container storefront">
      {focus && <PageLink className="text-button" href="/catalog">Весь каталог</PageLink>}
      <h1>{focus ? products.find(p=>p.id===focus)?.name : "Каталог"}</h1>
      <p>Выберите оборудование для вашего бизнеса</p>
      <div className={focus ? "detail-grid" : "catalog-grid"}>
        {products.filter(p=>!focus || p.id===focus).map(p=>
          <article key={p.id}>
            <div className="catalog-media">
            <a href={focus ? "/store"+p.photo : "/catalog/"+p.id} className="catalog-photo">
              <Image unoptimized width={720} height={720} src={"/store"+p.photo} alt={p.name}/>
            </a>
            {focus && <a className="other-view" href={p.id === "pos3" ? "/store/premium-terminal.webp" : "/store/premium-softpos.webp"}>
              <Image unoptimized width={64} height={64} src={p.id === "pos3" ? "/store/premium-terminal.webp" : "/store/premium-softpos.webp"} alt="" />
              Посмотреть в использовании
            </a>}
            </div>
            <div className="stack">
              <span className="eyebrow">{p.title}</span>
              {!focus && <h2><a href={"/catalog/"+p.id}>{p.name}</a></h2>}
              <p>{p.description}</p>
              {focus ? <dl>{specs[p.id].map(([label,value])=>
                <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
                : <a className="text-button" href={"/catalog/"+p.id}>Характеристики</a>}
              <div className="row between wrap">
                <strong>Цена по конфигурации</strong>
                <a className="btn primary" href={cartUrl(p.id,selection)}>Добавить в корзину</a>
              </div>
              {selection && <a className="text-button" href={productPath(new URLSearchParams(selection).get("product") || p.id)+"?"+selection+"#configure"}>Вернуться к комплекту</a>}
            </div>
          </article>)}
      </div>
    </main>
  </div></ReferenceFrame>;
}
