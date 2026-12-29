/** Security regression suite: ephemeral local D1/R2 and synthetic credentials only. */
import assert from "node:assert/strict";
import { pbkdf2Sync } from "node:crypto";
import { localWorker } from "./local-worker-fixture";
import { hashPassword } from "../apps/core-api/infrastructure/dev-password";

const { mf, db } = await localWorker("security-regression");
const origin = "http://localhost";
const password = crypto.randomUUID();
const secondary = crypto.randomUUID();
const email = "security@example.test";
const account = "security-qa";
const base = { origin, host: "localhost" };
const login = (value: string, role = "customer", address = email) =>
  mf.dispatchFetch(origin + "/api/auth/login", {
    method: "POST",
    headers: base,
    body: new URLSearchParams({ email: address, password: value, role, next: role === "admin" ? "/admin" : "/lk" }),
    redirect: "manual",
  });
const cookie = (r: Awaited<ReturnType<typeof login>>, prefix: string) => {
  const match = r.headers.get("set-cookie")?.match(new RegExp(prefix + "=[a-f0-9]{64}"))?.[0];
  assert.ok(match, "expected session cookie " + prefix);
  return match;
};
const core = (session: string) =>
  mf.dispatchFetch(origin + "/api/core?role=customer", { headers: { ...base, cookie: session } });
const upload = async (session: string, bytes: Uint8Array, purpose = "private", role = "customer") => {
  const form = new FormData();
  form.set("purpose", purpose);
  form.set("file", new File([new Uint8Array(bytes)], "test.png", { type: "image/png" }));
  const multipart = new Request(origin + "/api/media?role=" + role, { method: "POST", body: form });
  return mf.dispatchFetch(multipart.url, {
    method: "POST",
    headers: { ...base, cookie: session, "content-type": multipart.headers.get("content-type")! },
    body: await multipart.arrayBuffer(),
  });
};
try {
  const legacySalt = "b".repeat(32);
  const legacyHash = legacySalt + ":" + pbkdf2Sync(password, legacySalt, 100000, 32, "sha256").toString("hex");
  await db
    .prepare("INSERT INTO dev_accounts (id,email,role,password_hash,must_change) VALUES (?,?,?,?,0)")
    .bind(account, email, "customer", legacyHash)
    .run();
  const rejected = await Promise.all(Array.from({ length: 5 }, () => login("incorrect-password")));
  assert.ok(rejected.every((r) => r.status === 303 && r.headers.get("location")?.includes("error=1")));
  const lock = await db
    .prepare("SELECT blocked_until FROM dev_accounts WHERE id=?")
    .bind(account)
    .first<{ blocked_until: number }>();
  assert.ok(lock && lock.blocked_until > Date.now(), "parallel failures must lock the account");
  assert.match((await login(password)).headers.get("location") ?? "", /error=1/);
  await db.prepare("UPDATE dev_accounts SET blocked_until=NULL,attempts=0 WHERE id=?").bind(account).run();
  const primary = cookie(await login(password), "pc_session_customer");
  const migrated = await db
    .prepare("SELECT password_hash FROM dev_accounts WHERE id=?")
    .bind(account)
    .first<{ password_hash: string }>();
  assert.match(migrated?.password_hash ?? "", /^pbkdf2-sha256:600000:/);
  const enabled = await mf.dispatchFetch(origin + "/api/password?role=customer", {
    method: "POST",
    headers: { ...base, cookie: primary, "content-type": "application/json" },
    body: JSON.stringify({ action: "enable", password: secondary }),
  });
  assert.equal(enabled.status, 200);
  const unlock = cookie(enabled, "pc_unlock_customer");
  assert.equal((await core(primary + "; " + unlock)).status, 200);
  assert.equal(
    (
      await mf.dispatchFetch(origin + "/api/auth/logout", {
        method: "POST",
        headers: { ...base, cookie: primary + "; " + unlock },
        body: new URLSearchParams({ role: "customer" }),
        redirect: "manual",
      })
    ).status,
    303,
  );
  const next = cookie(await login(password), "pc_session_customer");
  assert.equal((await core(next + "; " + unlock)).status, 423);
  const unlocked = await mf.dispatchFetch(origin + "/api/password?role=customer", {
    method: "POST",
    headers: { ...base, cookie: next, "content-type": "application/json" },
    body: JSON.stringify({ action: "unlock", password: secondary }),
  });
  const session = next + "; " + cookie(unlocked, "pc_unlock_customer");
  assert.equal((await upload(session, new TextEncoder().encode("not an image"))).status, 400);
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
    "base64",
  );
  assert.equal((await upload(session, png, "publication")).status, 403);
  const uploaded = await upload(session, png);
  assert.equal(uploaded.status, 200);
  const { url } = (await uploaded.json()) as { url: string };
  assert.equal((await mf.dispatchFetch(origin + url)).status, 404);
  assert.equal(
    (await mf.dispatchFetch(origin + url + "?role=customer", { headers: { ...base, cookie: session } })).status,
    200,
  );
  const adminEmail = "qa-admin@example.test";
  await db
    .prepare("INSERT INTO dev_accounts (id,email,role,password_hash,must_change) VALUES (?,?,?,?,0)")
    .bind("qa-admin", adminEmail, "admin", await hashPassword(password))
    .run();
  const admin = cookie(await login(password, "admin", adminEmail), "pc_session_admin");
  const privateImage = await upload(admin, png, "private", "admin");
  assert.equal(privateImage.status, 200);
  const privateUrl = ((await privateImage.json()) as { url: string }).url;
  const publicFile = await upload(admin, png, "publication", "admin");
  assert.equal(publicFile.status, 200);
  const publicUrl = ((await publicFile.json()) as { url: string }).url;
  const publish = (cover: string) =>
    mf.dispatchFetch(origin + "/api/core?role=admin", {
      method: "POST",
      headers: { ...base, cookie: admin, "content-type": "application/json" },
      body: JSON.stringify({
        type: "saveArticle",
        article: {
          id: "",
          kind: "news",
          title: "QA article",
          category: "QA",
          summary: "QA",
          body: "<p>QA</p>",
          status: "published",
          cover,
          updated: new Date().toISOString(),
          position: 0,
        },
      }),
    });
  assert.equal((await publish(privateUrl)).status, 403);
  assert.equal((await mf.dispatchFetch(origin + publicUrl)).status, 404);
  assert.equal((await publish(publicUrl)).status, 200);
  assert.equal((await mf.dispatchFetch(origin + publicUrl)).status, 200);
  assert.equal((await mf.dispatchFetch(origin + privateUrl)).status, 404);
  const huge = await mf.dispatchFetch(origin + "/api/core?role=customer", {
    method: "POST",
    headers: { ...base, cookie: session, "content-type": "application/json" },
    body: "x".repeat(800_000),
  });
  assert.equal(huge.status, 413);
  assert.equal(huge.headers.get("x-content-type-options"), "nosniff");
  assert.match(huge.headers.get("content-security-policy") ?? "", /object-src 'none'/);
  await db
    .prepare("UPDATE dev_metadata SET value=? WHERE id LIKE 'login-rate-v1:%'")
    .bind(JSON.stringify({ window: Math.floor(Date.now() / 60000), count: 60 }))
    .run();
  assert.equal((await login(password)).status, 429);
  console.log(
    "Security regressions: concurrent lockout, session binding, file type and privacy, body bound, headers, rate limit: OK",
  );
} finally {
  await mf.dispose();
}
