import { pbkdf2Sync } from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { hashPassword, verifyPassword } from "../apps/core-api/infrastructure/dev-password";
test("dev password credentials are salted, verified and never stored as plaintext", async () => {
  const pw = "TestOnly!R3ndom-892";
  const first = await hashPassword(pw),
    second = await hashPassword(pw);
  assert.notEqual(first, second);
  assert.match(first, /^pbkdf2-sha256:600000:[a-f0-9]{32}:[a-f0-9]{64}$/);
  assert.equal(await verifyPassword(pw, first), true);
  assert.equal(await verifyPassword("wrong-password", first), false);
  assert.equal(await verifyPassword(pw, "invalid"), false);
  const salt = "a".repeat(32);
  const legacy = salt + ":" + pbkdf2Sync(pw, salt, 100000, 32, "sha256").toString("hex");
  assert.equal(await verifyPassword(pw, legacy), true);
  await assert.rejects(hashPassword("too-short"));
});
