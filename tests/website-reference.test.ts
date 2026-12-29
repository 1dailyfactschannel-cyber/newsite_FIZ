import { test } from "node:test";
import assert from "node:assert/strict";
import { reference } from "../apps/website/reference-markup";

test("reference presentation is independent of the legacy application runtime",()=>{
  for(const html of Object.values(reference)){
    assert.doesNotMatch(html,/<script\b|\bon(?:click|submit|load)=|\/api\/v1|127\.0\.0\.1:4000|href="[^"]*\.html/i);
  }
  assert.match(reference.nav,/href="\/catalog"/);
  assert.match(reference.nav,/href="\/lk"/);
  assert.match(reference.nav,/href="\/#configure"/);
  assert.match(reference.products,/href="\/cloud"/);
  assert.match(reference.support,/href="\/lk#support"/);
  assert.doesNotMatch(reference.support,/<form\b/);
});

test("public support, footer and partners omit placeholder contacts", () => {
  for (const html of Object.values(reference)) {
    assert.doesNotMatch(html, /example\.test|000-00-00|Демо-контакты/i);
  }
  assert.match(reference.support, /href="\/lk#support"/);
});

test("storefront delegates its only tariff selector to the shared checkout", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../apps/website/product-purchase.tsx", import.meta.url), "utf8");
  assert.equal(source.match(/<Checkout\b/g)?.length, 1);
  assert.doesNotMatch(source, /premium-plans|\.plans\.map|Выбрать тариф/);
  assert.match(source, /getElementById\("plans"\)/);
});
