import { test } from "node:test";
import assert from "node:assert/strict";
import { sameOrigin, secureCookie } from "../apps/core-api/presentation/http/request-origin";

test("local Next rewritten URL does not block the genuine browser origin", () => {
  const original = process.env.APP_ORIGIN;
  delete process.env.APP_ORIGIN;
  try {
    const req = new Request("http://localhost:3000/api/core",{headers:{host:"127.0.0.1:3000",origin:"http://127.0.0.1:3000"}});
    assert.equal(sameOrigin(req),true);
    assert.equal(secureCookie(req),false);
    assert.equal(sameOrigin(new Request("http://localhost:3000/api/core",{headers:{host:"127.0.0.1:3000",origin:"http://foreign.test"}})),false);
    assert.equal(sameOrigin(new Request("http://localhost:3000/api/core",{headers:{host:"127.0.0.1:3000"}})),false);
    process.env.APP_ORIGIN="https://poscore.example.test";
    const proxy=new Request("http://internal:3000/api/core",{headers:{host:"internal:3000",origin:"https://poscore.example.test"}});
    assert.equal(sameOrigin(proxy),true);
    assert.equal(secureCookie(proxy),true);
    assert.equal(sameOrigin(new Request("http://internal:3000/api/core",{headers:{host:"internal:3000",origin:"https://foreign.test","x-forwarded-host":"foreign.test"}})),false);
  } finally {if(original===undefined)delete process.env.APP_ORIGIN;else process.env.APP_ORIGIN=original;}
});
