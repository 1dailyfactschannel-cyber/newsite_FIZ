import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { newWorkspace } from "../apps/core-api/infrastructure/repository";
import { catalog } from "../apps/core-api/application/catalog";
import { Checkout } from "../packages/ui/order-tools";
import { M4News } from "../apps/website/m4-sections";
import { checkoutHref } from "../apps/website/checkout-selection";
import type { Core } from "../packages/api-client";
import { defaults } from "../packages/contracts/crm";

test("an empty database presents no fictitious tariffs, banks, total or contact details", () => {
  const snapshot = catalog(newWorkspace());
  const core: Core = {data:snapshot,busy:false,error:"",notice:"",locked:false,signedIn:false,refresh:async()=>{},mutate:async()=>null};
  const page = renderToStaticMarkup(<Checkout core={core} />);
  assert.match(page,/Тарифы пока не опубликованы/);
  assert.match(page,/Банки пока не подключены/);
  assert.match(page,/Цена не задана/);
  assert.match(page,/Не выбран/);
  assert.doesNotMatch(page,/0\s*₽\s*\/\s*мес\.|Иван|000-00-00|name@company.ru/);
  assert.match(renderToStaticMarkup(<M4News core={core} />),/Пока нет опубликованных новостей/);
  assert.doesNotMatch(checkoutHref("pos3"),/plan=business/);
  assert.equal(defaults().people.length,1);
  assert.equal(defaults().people[0].schedule,"");
});
