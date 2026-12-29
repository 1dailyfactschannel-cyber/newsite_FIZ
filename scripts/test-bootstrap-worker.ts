/** Fresh ephemeral D1: initial account seed remains usable and never resets an existing account. */
import assert from "node:assert/strict";
import {localWorker} from "./local-worker-fixture";
import {hashPassword} from "../apps/core-api/infrastructure/dev-password";

const password=crypto.randomUUID();
const passwordHash=await hashPassword(password);
const initial=(["admin","customer","service"] as const).map(role=>({id:crypto.randomUUID(),email:role+"@example.test",role,passwordHash}));
const {mf,db}=await localWorker("auth-bootstrap-integration",{DEV_BOOTSTRAP:JSON.stringify(initial)});
const origin="http://localhost";
const login=()=>mf.dispatchFetch(origin+"/api/auth/login",{method:"POST",headers:{origin,host:"localhost","content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({email:initial[0].email,password,role:"admin",next:"/admin"}),redirect:"manual"});
try {
  assert.equal((await mf.dispatchFetch(origin+"/api/core?surface=website")).status,200);
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM dev_accounts").first<{n:number}>())?.n,0);
  const a=await login();
  assert.equal(a.status,303);assert.match(a.headers.get("location")??"",/\/login\/change/);
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM dev_accounts").first<{n:number}>())?.n,3);
  const newPassword=crypto.randomUUID();
  await db.prepare("UPDATE dev_accounts SET password_hash=?,must_change=0 WHERE id=?").bind(await hashPassword(newPassword),initial[0].id).run();
  const denied=await login();assert.equal(denied.status,303);assert.match(denied.headers.get("location")??"",/error=1/);
  const unknown=await mf.dispatchFetch(origin+"/api/auth/login",{method:"POST",headers:{origin,host:"localhost","content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({email:"unknown@example.test",password,role:"admin",next:"/admin"}),redirect:"manual"});
  assert.match(unknown.headers.get("location")??"",/error=1/);
  const saved=await db.prepare("SELECT password_hash,must_change FROM dev_accounts WHERE id=?").bind(initial[0].id).first<{password_hash:string;must_change:number}>();
  assert.notEqual(saved?.password_hash,passwordHash);assert.equal(saved?.must_change,0);
  console.log("Fresh bootstrap, read-only public GET, initial password change preservation: OK");
}finally{await mf.dispose();}
