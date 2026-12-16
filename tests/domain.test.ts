import { test } from "node:test";
import assert from "node:assert/strict";
import {
  quote,
  orderTransition,
  ticketTransition,
} from "../apps/core-api/domain/rules";
import { sanitizeHtml } from "../apps/core-api/domain/content";
test("pricing computed server-side, extras deduplicated", () => {
  assert.equal(quote("pos3", 2, ["fn", "fn"]).amount, 83700);
  assert.throws(() => quote("pos3", 0, []));
  assert.throws(() => quote("pos3", 1, ["unknown"]));
});
test("order stages cannot be skipped or reopened", () => {
  assert.doesNotThrow(() => orderTransition("Новая заявка", "В работе"));
  assert.throws(() => orderTransition("Новая заявка", "Доставка"));
  assert.throws(() => orderTransition("Завершён", "В работе"));
});
test("closed repair is protected", () => {
  assert.throws(() => ticketTransition("Закрыта", "В работе"));
});
test("CMS sanitizes untrusted HTML and invalid image sources", () => {
  assert.equal(
    sanitizeHtml(
      '<script>alert(1)</script><p onclick="alert(1)">text</p><img src="javascript:x"><b>ok</b>',
    ),
    "<p>text</p><b>ok</b>",
  );
  assert.equal(
    sanitizeHtml('<img src="/api/media/abcd-ef">'),
    '<img src="/api/media/abcd-ef" alt="Иллюстрация">',
  );
});
