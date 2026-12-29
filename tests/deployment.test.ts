import { test } from "node:test";
import assert from "node:assert/strict";
import { surfaceForPath } from "../packages/contracts/deployment";
import { parseJob } from "../apps/core-api/infrastructure/jobs";

test("gateway paths map to distinct services", () => {
  for (const [path, surface] of [
    ["/api/core", "core-api"], ["/api/auth/session", "core-api"], ["/lk", "customer-portal"],
    ["/admin", "admin-portal"], ["/service", "service-portal"], ["/catalog/pos3", "website"],
    ["/login", "website"], ["/administer", "website"],
  ] as const) {
    assert.equal(surfaceForPath(path), surface);
  }
});
test("queue only accepts bounded, idempotent maintenance jobs", () => {
  assert.deepEqual(parseJob({type:"prune-expired-sessions",attempt:0}),{type:"prune-expired-sessions",attempt:0});
  for (const job of [null, {}, {type:"unknown",attempt:0}, {type:"prune-expired-sessions",attempt:4}, {type:"prune-expired-sessions",attempt:1.5}]) {
    assert.equal(parseJob(job),null);
  }
});
