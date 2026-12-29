import { test } from "node:test";
import assert from "node:assert/strict";
import { checkoutHref, readSelection, selectionQuery } from "../apps/website/checkout-selection";

test("product-specific tariff links and old checkout parameters retain selection",()=>{
  assert.match(checkoutHref("softpos","pro"),/^\/cloud\?product=softpos&plan=pro/);
  assert.match(checkoutHref("pos3","start"),/^\/\?product=pos3&plan=start/);
  const params={product:"softpos",plan:"pro",qty:"3",extras:"fn36,training",bank:"north",email:"demo@example.test"};
  assert.equal(readSelection(params,"pos3"),null);
  assert.deepEqual(readSelection(params,"softpos"),{product:"softpos",plan:"pro",quantity:3,selected:["training"],bankId:"north"});
  assert.doesNotMatch(selectionQuery(params),/email/);
});
