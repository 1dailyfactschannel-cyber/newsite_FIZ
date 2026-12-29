import { test } from "node:test";
import assert from "node:assert/strict";
import { industries, connectionSteps, m4Faq, isM4News } from "../apps/website/m4-content";
import { matchDocs } from "../apps/website/docs-search";
import { seed } from "./fixtures/seed";

test("M4 landing includes eight industries, four stages and source-based FAQ",()=>{
  assert.equal(industries.length,8);
  assert.equal(connectionSteps.length,4);
  assert.ok(m4Faq.length>=8);
});
test("M4 news excludes unrelated and draft content",()=>{
  const base=seed.articles[0];
  assert.equal(isM4News({...base,title:"М4касса: запуск",status:"published"}),true);
  assert.equal(isM4News({...base,title:"Облачная фискализация: обновление",status:"published"}),true);
  assert.equal(isM4News({...base,title:"SoftPOS",status:"draft"}),false);
  assert.equal(isM4News({...base,title:"Оборудование и склад",summary:"Новая поставка",category:"Оборудование"}),false);
});
test("documentation search matches multiple words and ignores ё/е",()=>{
  const doc=seed.articles.find(a=>a.kind==="docs")!;
  assert.ok(matchDocs(doc,"быстрый старт"));
  assert.ok(matchDocs(doc,"выберите устройство"));
  assert.ok(!matchDocs(doc,"несуществующая тема"));
  assert.ok(matchDocs({...doc,title:"Электронный чек"},"электронный чёк"));
});
