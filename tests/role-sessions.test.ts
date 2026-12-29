import { test } from "node:test";
import assert from "node:assert/strict";
import { selectRoleSession } from "../app/session-selection";
import { requestRole } from "../app/request-role";
import { legacySessionCookie, sessionCookieFor, unlockCookieFor, type Identity } from "../packages/contracts/identity";
import { seed, fixtureDefaults } from "./fixtures/seed";
import { permitted } from "../apps/core-api/application/access";
import { applyCommand } from "../apps/core-api/application/commands";
import { commandSchema } from "../apps/core-api/presentation/validation";

const admin: Identity = {id:"a",email:"admin@example.test",role:"admin",mustChange:false};
const customer: Identity = {id:"c",email:"client@example.test",role:"customer",mustChange:false};
const service: Identity = {id:"s",email:"service@example.test",role:"service",mustChange:false};
const identities = new Map([["admin-token",admin],["customer-token",customer],["service-token",service]]);
const lookup=async (token?:string)=>identities.get(token ?? "") ?? null;

test("independent portal sessions survive signing in as a client",async()=>{
  const cookies=new Map([[sessionCookieFor("admin"),"admin-token"],[sessionCookieFor("customer"),"customer-token"],[sessionCookieFor("service"),"service-token"],[legacySessionCookie,"customer-token"],[unlockCookieFor("admin"),"admin-unlock"]]);
  const read=(name:string)=>cookies.get(name);
  assert.equal((await selectRoleSession("admin",read,lookup))?.user,admin);
  assert.equal((await selectRoleSession("admin",read,lookup))?.unlock,"admin-unlock");
  assert.equal((await selectRoleSession("customer",read,lookup))?.user,customer);
  assert.equal((await selectRoleSession("service",read,lookup))?.user,service);
  cookies.delete(sessionCookieFor("customer"));
  assert.equal((await selectRoleSession("admin",read,lookup))?.user,admin);
  assert.equal((await selectRoleSession("customer",read,lookup))?.legacy,true);
  cookies.set(sessionCookieFor("admin"),"customer-token");
  assert.equal(await selectRoleSession("admin",read,lookup),null);
  cookies.delete(sessionCookieFor("admin"));
  assert.equal(await selectRoleSession("admin",read,lookup),null);
});
test("surface selects the role but cannot elevate a session",()=>{
  assert.equal(requestRole(new Request("https://pos.example/api/core?surface=admin")),"admin");
  assert.equal(requestRole(new Request("https://pos.example/api/core?surface=website")),"customer");
  assert.equal(requestRole(new Request("https://pos.example/api/core?surface=portal",{headers:{referer:"https://pos.example/admin"}})),"admin");
  assert.equal(requestRole(new Request("https://pos.example/api/core",{headers:{referer:"https://other.example/admin"}})),"customer");
});
test("administrator can save CRM permissions and move orders; client and service cannot",async()=>{
  const cookies=new Map([[sessionCookieFor("admin"),"admin-token"],[sessionCookieFor("customer"),"customer-token"]]);
  const actor=(await selectRoleSession("admin",name=>cookies.get(name),lookup))!.user;
  const data=structuredClone(seed);
  const config=fixtureDefaults();
  const save=commandSchema.parse({type:"configureCRM",version:0,config});
  assert.equal(permitted(data,actor,save),true);
  assert.equal(permitted(data,customer,save),false);
  assert.equal(permitted(data,service,save),false);
  applyCommand(data,save,actor);
  const {id}=applyCommand(data,commandSchema.parse({type:"createOrder",source:"CRM",bankId:"north",bankVersion:1,customer:"Тест",email:"crm@example.test",phone:"+70000000000",productId:"pos3",planId:"start",quantity:1,extras:[]}),actor);
  const move=commandSchema.parse({type:"moveCRM",id,column:"s1"});
  assert.equal(permitted(data,actor,move),true);
  assert.equal(permitted(data,customer,move),false);
  assert.equal(permitted(data,service,move),false);
  applyCommand(data,move,actor);
  assert.equal(data.crm?.records[id].column,"s1");
});
