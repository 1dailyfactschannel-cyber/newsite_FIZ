import { test } from "node:test";
import assert from "node:assert/strict";
import { validMedia, docxMime } from "../apps/core-api/domain/media-validation";
import { makeDocx } from "../packages/documents/word";
import { checkDevQuota } from "../apps/core-api/application/dev-quota";
import { sanitizeHtml } from "../apps/core-api/domain/content";

test("media rejects forged formats and accepts a bounded actual DOCX", () => {
  const text = new TextEncoder().encode("not a file of that format");
  for (const mime of ["image/png", "image/jpeg", "image/webp", "image/gif", "application/pdf", docxMime]) {
    assert.equal(validMedia(text, mime), false);
  }
  assert.equal(validMedia(new Uint8Array(makeDocx("QA {{name}}")), docxMime), true);
  assert.equal(validMedia(new Uint8Array(5 * 1024 * 1024 + 1), "image/png"), false);
});
test("dev quota rejects growing oversized data without blocking reductions", () => {
  assert.doesNotThrow(() => checkDevQuota(100, 200));
  assert.doesNotThrow(() => checkDevQuota(400_000, 350_000));
  assert.throws(() => checkDevQuota(299_999, 300_001), /квота/i);
});
test("rich text parses attributes and removes active content from malformed markup", () => {
  const input =
    '<svg><script>alert(1)</script></svg><a href="&#106;avascript:alert(1)">A</a><img src="/api/media/abcd" onerror="alert(1)"><p onclick="x">B';
  const safe = sanitizeHtml(input);
  assert.equal(safe, '<a>A</a><img src="/api/media/abcd" alt="Иллюстрация" /><p>B</p>');
  assert.equal(sanitizeHtml(safe), safe);
});
