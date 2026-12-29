import { test } from "node:test";
import assert from "node:assert/strict";
import { acceptsPath, surfaceForPath } from "../packages/contracts/deployment";
import { parseJob } from "../apps/core-api/infrastructure/jobs";

test("frontends cannot serve API or another frontend's private routes", () => {
  for (const [path, surface] of [
    ["/api/core", "core-api"], ["/api/auth/session", "core-api"], ["/lk", "customer-portal"],
    ["/admin", "admin-portal"], ["/service", "service-portal"], ["/catalog/pos3", "website"],
    ["/login", "website"], ["/administer", "website"],
  ] as const) {
    assert.equal(surfaceForPath(path), surface);
    for (const s of ["core-api","customer-portal","admin-portal","service-portal","website"]) {
      assert.equal(acceptsPath(s,path),s===surface);
    }
  }
  assert.equal(acceptsPath(undefined, "/api/core"), true);
  assert.equal(acceptsPath("admin-portal", "/healthz"), true);
});
test("queue only accepts bounded, idempotent maintenance jobs", () => {
  assert.deepEqual(parseJob({type:"prune-expired-sessions",attempt:0}),{type:"prune-expired-sessions",attempt:0});
  for (const job of [null, {}, {type:"unknown",attempt:0}, {type:"prune-expired-sessions",attempt:4}, {type:"prune-expired-sessions",attempt:1.5}]) {
    assert.equal(parseJob(job),null);
  }
});
