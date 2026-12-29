import { test } from "node:test";
import assert from "node:assert/strict";
import { readCookie, setCookie, clearCookie } from "../apps/core-api/presentation/http/cookies";
import { createCoreApp } from "../apps/core-api/main";

test("session cookie transport preserves independent secure cookies",()=>{
  const r=new Response(null);
  setCookie(r,"pc_session","abc",true,"Lax");setCookie(r,"pc_unlock","def",true,"Strict");
  assert.equal(r.headers.getSetCookie().length,2);
  assert.match(r.headers.getSetCookie()[0],/HttpOnly; SameSite=Lax; Max-Age=28800; Secure/);
  clearCookie(r,"pc_session",true);
  assert.match(r.headers.getSetCookie()[2],/Max-Age=0; Secure/);
  assert.equal(readCookie(new Request("https://example.test",{headers:{cookie:"pc_session=abc; pc_unlock=def"}}),"pc_unlock"),"def");
});
test("Nest Fastify exposes only API routes, rejects invalid origin and bounds multipart",async()=>{
  const previous=process.env.APP_ORIGIN;process.env.APP_ORIGIN="https://poscore.test";
  const app=await createCoreApp();
  try {
    await app.init();const server=app.getHttpAdapter().getInstance();await server.ready();
    const identity=await server.inject({method:"GET",url:"/api/auth/session"});
    assert.equal(identity.statusCode,401);assert.equal(identity.headers["cache-control"],"private, no-store");
    const denied=await server.inject({method:"POST",url:"/api/core",headers:{origin:"https://evil.test","content-type":"application/json"},payload:"{}"});
    assert.equal(denied.statusCode,403);
    const noSession=await server.inject({method:"POST",url:"/api/core",headers:{origin:"https://poscore.test","content-type":"application/json"},payload:"{}"});
    assert.equal(noSession.statusCode,401);
    const form=await server.inject({method:"POST",url:"/api/auth/login",headers:{origin:"https://poscore.test","content-type":"application/x-www-form-urlencoded"},payload:"role=invalid"});
    assert.equal(form.statusCode,400);
    const tooBig=await server.inject({method:"POST",url:"/api/media",headers:{origin:"https://poscore.test","content-type":"application/octet-stream"},payload:Buffer.alloc(6*1024*1024+1)});
    assert.equal(tooBig.statusCode,413);
    assert.equal((await server.inject({method:"GET",url:"/admin"})).statusCode,404);
    const doc=await server.inject({method:"GET",url:"/api/openapi.json"});
    assert.equal(doc.statusCode,200);assert.ok(doc.json().paths["/api/core"]);
  } finally {await app.close(); if(previous===undefined)delete process.env.APP_ORIGIN;else process.env.APP_ORIGIN=previous;}
});
