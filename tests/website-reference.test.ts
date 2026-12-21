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
