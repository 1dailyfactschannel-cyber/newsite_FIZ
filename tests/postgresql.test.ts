import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { eq } from "drizzle-orm";
import * as schema from "../db/schema";
import { newWorkspace } from "../apps/core-api/infrastructure/repository";
import { hashPassword, verifyPassword, safeNext, type Identity } from "../apps/core-api/infrastructure/auth";
import { permitted, project } from "../apps/core-api/application/access";
import { applyCommand } from "../apps/core-api/application/commands";
import { seed } from "./fixtures/seed";
test("PostgreSQL migration creates empty tables and stores account identifiers and business records", async () => {
  const client = new PGlite();
  try {
    const db = drizzle(client, {schema});
    await migrate(db,{migrationsFolder:"drizzle/postgresql"});
    assert.deepEqual(await db.select().from(schema.accounts),[]);
    assert.deepEqual(await db.select().from(schema.workspaces),[]);
    const data=newWorkspace();
    assert.ok(Object.values(data).every(v=>Array.isArray(v)?v.length===0:Object.keys(v).length===0));
    const hash=hashPassword("Temporary-password-123");
    assert.ok(verifyPassword("Temporary-password-123",hash));
    assert.ok(!verifyPassword("wrong-password",hash));
    assert.notEqual(hash,hashPassword("Temporary-password-123"));
    await db.insert(schema.accounts).values({id:"a",email:"account@example.test",role:"admin",passwordHash:hash});
    const [account]=await db.select().from(schema.accounts).where(eq(schema.accounts.id,"a"));
    assert.equal(account.mustChange,true);
    await db.insert(schema.workspaces).values({id:"platform",version:1,data});
    const [row]=await db.select().from(schema.workspaces);
    assert.deepEqual(row.data,data);
  } finally {await client.close();}
});
test("role and ownership checks prevent foreign order, document and payment changes",()=>{
  const s=structuredClone(seed);
  const a:Identity={id:"a",email:"a@example.test",role:"customer",mustChange:false};
  const b:Identity={id:"b",email:"b@example.test",role:"customer",mustChange:false};
  const base={type:"createOrder" as const,bankId:"north",bankVersion:1,productId:"pos3",planId:"start",quantity:1,extras:[],phone:"+7 999 123 4567",customer:"Same name"};
  const first=applyCommand(s,{...base,email:a.email}).id;
  const second=applyCommand(s,{...base,email:b.email}).id;
  assert.deepEqual(project(s,a).orders.map(x=>x.id),[first]);
  assert.deepEqual(project(s,b).orders.map(x=>x.id),[second]);
  assert.equal(permitted(s,a,{type:"updatePayment",id:first,payment:"Оплачено"}),false);
  assert.equal(permitted(s,a,{type:"setFiscalReminder",id:second,days:7}),false);
  assert.equal(permitted(s,a,{...base,email:b.email}),false);
  assert.equal(permitted(s,a,{...base,email:a.email,source:"CRM"}),false);
  assert.equal(permitted(s,a,{type:"setFiscalReminder",id:first,days:7}),true);
  assert.equal(project(s,a).crm,undefined);
  assert.equal(safeNext("customer","//evil.example"),"/lk");
  assert.equal(safeNext("customer","/admin"),"/lk");
  assert.equal(safeNext("admin","/admin#deals"),"/admin#deals");
});
test("clean installation can create a tariff and configure pricing",()=>{
  const s=newWorkspace();
  applyCommand(s,{type:"savePlan",id:"",name:"Тариф",price:100,description:"Описание",features:"Сервис"});
  applyCommand(s,{type:"savePrice",id:"pos3",price:1000});
  assert.equal(s.plans[0].version,1);assert.equal(s.pricing?.pos3,1000);
  assert.throws(()=>applyCommand(s,{type:"savePrice",id:"unknown",price:100}));
});
