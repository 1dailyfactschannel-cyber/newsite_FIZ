/** Integration check for the built worker, using ephemeral local D1 only. */
import assert from "node:assert/strict";
import { localWorker } from "./local-worker-fixture";
import { fixtureDefaults, seed } from "../tests/fixtures/seed";
import { applyCommand } from "../apps/core-api/application/commands";
import { getCRM } from "../packages/contracts/crm-view";
import { operatorState } from "../packages/contracts/operator-routing";
import type { Snapshot } from "../packages/contracts";
import type { Identity } from "../packages/contracts/identity";

const {mf,db}=await localWorker("queue-integration");
try{
  const admin:Identity={id:"test-admin",email:"admin@example.test",role:"admin",mustChange:false};
  const customer:Identity={id:"test-customer",email:"customer@example.test",role:"customer",mustChange:false};
  const s=structuredClone(seed);s.orders=[];s.documents=[];s.crm=undefined;
  const config=fixtureDefaults();
  config.people=config.people.slice(0,1).map(p=>({...p,active:true,workSchedule:{days:[1,2,3,4,5,6,7],start:"00:00",end:"00:00"}}));
  const employeeId=config.people[0].id;
  config.routing={enabled:true,mode:"fixed",members:[employeeId],fixed:employeeId,activeLimit:1};
  applyCommand(s,{type:"configureCRM",version:0,config},admin);
  const {id}=applyCommand(s,{type:"createOrder",bankId:"north",bankVersion:1,customer:"QA only",email:customer.email,phone:"+79990000001",productId:"pos3",planId:"start",quantity:1,extras:[]},customer);
  assert.equal(getCRM(s).records[id].details.owner,"");
  // Seed the last line event before the timer, without executing a browser command.
  s.crm!.operators={history:[{id:"fixture",employeeId,employeeName:config.people[0].name,status:"online",at:new Date().toISOString(),actorId:admin.id,actorEmail:admin.email}],assignments:[]};
  await db.prepare("INSERT INTO dev_platform_state (id,version,data) VALUES ('platform',?,?)").bind(1,JSON.stringify(s)).run();
  const tick=()=>mf.dispatchFetch("http://localhost/cdn-cgi/local/scheduled?cron="+encodeURIComponent("* * * * *"));
  const state=async()=>{
    const row=await db.prepare("SELECT version,data FROM dev_platform_state WHERE id='platform'").first<{version:number;data:string}>();
    assert.ok(row);
    return {version:row.version,data:JSON.parse(row.data) as Snapshot};
  };
  let r=await tick();assert.equal(r.status,200,await r.text());
  let result=await state();
  assert.equal(result.version,2);
  assert.equal(result.data.crm!.records[id].details.owner,employeeId);
  assert.equal(result.data.audit[0].actorRole,"system");
  r=await tick();assert.equal(r.status,200,await r.text());
  result=await state();
  assert.equal(result.version,2);
  assert.equal(operatorState(result.data.crm!).assignments.length,1);
  console.log("Built Worker scheduled event + D1 CAS + repeated no-op: OK");
}finally{await mf.dispose();}
