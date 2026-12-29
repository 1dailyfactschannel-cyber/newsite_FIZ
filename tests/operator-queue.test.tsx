import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { fixtureDefaults, seed } from "./fixtures/seed";
import { getCRM } from "../packages/contracts/crm-view";
import { dispatchQueue, applyOperatorCommand } from "../apps/core-api/domain/operator-queue";
import { applyCommand } from "../apps/core-api/application/commands";
import { activeOperatorLoads, operatorLimit, queueCanDispatch, queueLimitSchema, eligibleOperator, inSchedule, lineStatus, operatorState, pendingOrders } from "../packages/contracts/operator-routing";
import { permitted } from "../apps/core-api/application/access";
import { commandSchema } from "../apps/core-api/presentation/validation";
import { LineSelect, RoutingEditor, lineReportRows } from "../apps/admin-portal/crm/operator-line";
import type { Identity } from "../packages/contracts/identity";
import type { Core } from "../packages/api-client";
import type { Snapshot } from "../packages/contracts";

const admin:Identity={id:"admin",role:"admin",email:"admin@example.test",mustChange:false};
const customer:Identity={id:"c",role:"customer",email:"customer@example.test",mustChange:false};
const monday=Date.parse("2026-12-21T07:00:00Z");
function setup(){
 const s:Snapshot=structuredClone(seed);s.orders=[];s.documents=[];s.crm=undefined;
 const config=fixtureDefaults();
 config.timezone="Europe/Moscow";
 config.people=config.people.slice(0,2).map(p=>({...p,active:true,workSchedule:{days:[1,2,3,4,5],start:"09:00",end:"18:00"}}));
 const ids=config.people.map(p=>p.id);
 config.routing={enabled:true,mode:"round_robin",members:ids,fixed:""};
 applyCommand(s,{type:"configureCRM",version:0,config},admin);
 const choices=(id:string)=>({type:"createOrder" as const,bankId:"north",bankVersion:1,customer:id,email:customer.email,phone:"+79990000001",productId:"pos3",planId:"start",quantity:1,extras:[]});
 const add=(name:string,created:string)=>{const q=getCRM(s).config.routing!;q.enabled=false;const {id}=applyCommand(s,choices(name),customer);q.enabled=true;const o=s.orders.find(o=>o.id===id)!;o.created=created;return id;};
 return {s,crm:getCRM(s),ids,add};
}
test("FIFO and round robin use only online staff within schedule; existing assignments remain",()=>{
 const {s,crm,ids,add}=setup();
 const a=add("A","2026-12-21T06:00:00Z"),b=add("B","2026-12-21T06:01:00Z"),c=add("C","2026-12-21T06:02:00Z");
 assert.equal(pendingOrders(s,crm).length,3);
 // Both go online before the shift; no queue is distributed.
 applyOperatorCommand(s,{type:"setLineStatus",employeeId:ids[0],status:"online"},admin,monday-7200000);
 applyOperatorCommand(s,{type:"setLineStatus",employeeId:ids[1],status:"online"},admin,monday-7200000);
 assert.equal(pendingOrders(s,crm).length,3);
 assert.equal(dispatchQueue(s,monday),3);
 assert.equal(crm.records[a].details.owner,ids[0]);
 assert.equal(crm.records[b].details.owner,ids[1]);
 assert.equal(crm.records[c].details.owner,ids[0]);
 assert.deepEqual(operatorState(crm).assignments.map(a=>a.orderId),[c,b,a]);
 applyOperatorCommand(s,{type:"setLineStatus",employeeId:ids[0],status:"break"},admin,monday+1000);
 // Adding new fixtures directly avoids real-time dispatch on the current system clock.
 const d=add("D","2026-12-21T06:03:00Z");dispatchQueue(s,monday+2000);
 assert.equal(crm.records[d].details.owner,ids[1]);
 assert.equal(crm.records[a].details.owner,ids[0]);
 applyOperatorCommand(s,{type:"setLineStatus",employeeId:ids[1],status:"offline"},admin,monday+3000);
 const e=add("E","2026-12-21T06:04:00Z");assert.equal(dispatchQueue(s,monday+4000),0);
 assert.equal(crm.records[e].details.owner,"");
 assert.equal(lineStatus(crm,ids[0]),"break");
 assert.equal(operatorState(crm).history.length,4);
});
test("fixed queue never falls back to another employee",()=>{
 const {s,crm,ids,add}=setup();
 crm.config.routing={enabled:true,mode:"fixed",members:ids,fixed:ids[1]};
 const id=add("A","2026-12-21T06:00:00Z");
 applyOperatorCommand(s,{type:"setLineStatus",employeeId:ids[0],status:"online"},admin,monday);
 assert.equal(crm.records[id].details.owner,"");
 applyOperatorCommand(s,{type:"setLineStatus",employeeId:ids[1],status:"online"},admin,monday);
 assert.equal(crm.records[id].details.owner,ids[1]);
});
test("working hours support timezone and overnight shifts; no schedule is ineligible",()=>{
 const {crm,ids}=setup();const p=crm.config.people[0];
 assert.equal(inSchedule(p,"Europe/Moscow",monday),true);
 assert.equal(inSchedule(p,"Europe/Moscow",Date.parse("2026-12-21T15:00:00Z")),false);
 p.workSchedule={days:[1],start:"22:00",end:"06:00"};
 assert.equal(inSchedule(p,"Europe/Moscow",Date.parse("2026-12-21T22:00:00Z")),true);
 assert.equal(inSchedule(p,"Europe/Moscow",Date.parse("2026-12-22T03:00:00Z")),false);
 p.workSchedule=undefined;p.schedule="";
 assert.equal(eligibleOperator(crm,ids[0],monday),false);
});
test("status command is admin-only and logs actor; profile and reports show timestamps",()=>{
 const {s,crm,ids}=setup();
 const cmd={type:"setLineStatus" as const,employeeId:ids[0],status:"online" as const};
 assert.equal(permitted(s,customer,cmd),false);assert.equal(permitted(s,admin,cmd),true);
 assert.equal(commandSchema.safeParse({...cmd,actorId:"fake"}).success,false);
 assert.throws(()=>applyOperatorCommand(s,cmd,customer,monday),/прав/);
 applyOperatorCommand(s,cmd,admin,monday);
 applyOperatorCommand(s,cmd,admin,monday+1000);
 assert.equal(operatorState(crm).history.length,1);
 assert.equal(operatorState(crm).history[0].actorId,admin.id);
 const core:Core={data:s,locked:false,signedIn:true,busy:false,error:"",notice:"",refresh:async()=>{},mutate:async()=>null};
 assert.match(renderToStaticMarkup(<LineSelect core={core} crm={crm} employeeId={ids[0]}/>),/В сети/);
 assert.match(renderToStaticMarkup(<RoutingEditor core={core} crm={crm} config={crm.config} patch={()=>{}}/>),/Равномерно по очереди/);
 const report=lineReportRows(crm,"2026-12-21","2026-12-21",at=>at.slice(0,10));
 assert.equal(report.history[0][1],"В сети");assert.match(String(report.history[0][2]),/10:00:00/);
});

test("new customer order is assigned by server routing, not competing initial automation",()=>{
 const {s,crm,ids}=setup();
 crm.config.people.forEach(p=>{p.workSchedule={days:[1,2,3,4,5,6,7],start:"00:00",end:"00:00"}});
 crm.config.rules.push({id:"old",name:"Назначить вручную",event:"Новая заявка",field:"source",value:"Сайт",action:"Назначить",target:crm.config.people[1].name,enabled:true});
 applyCommand(s,{type:"setLineStatus",employeeId:ids[0],status:"online"},admin);
 assert.match(s.audit[0].action,/Статус линии: В сети/);
 const {id}=applyCommand(s,{type:"createOrder",bankId:"north",bankVersion:1,customer:"Новый",email:customer.email,phone:"+79990000001",productId:"pos3",planId:"start",quantity:1,extras:[]},customer);
 assert.equal(crm.records[id].details.owner,ids[0]);
 assert.equal(operatorState(crm).assignments[0].orderId,id);
});

test("queue observes common and individual limits across a batch; oldest pending stays first",()=>{
 const {s,crm,ids,add}=setup();
 crm.config.routing!.activeLimit=1;
 crm.config.people[1].queueLimit=2;
 const [a,b,c,d]=["A","B","C","D"].map((name,i)=>add(name,"2026-12-21T06:0"+i+":00Z"));
 for(const employeeId of ids)applyOperatorCommand(s,{type:"setLineStatus",employeeId,status:"online"},admin,monday-7200000);
 assert.equal(dispatchQueue(s,monday),3);
 assert.deepEqual([a,b,c,d].map(id=>crm.records[id].details.owner),[ids[0],ids[1],ids[1],""]);
 assert.deepEqual(ids.map(id=>activeOperatorLoads(s,crm).get(id)),[1,2]);
 assert.equal(queueCanDispatch(s,crm,monday),false);
 crm.config.people[1].queueLimit=1;
 assert.equal(dispatchQueue(s,monday),0);
 assert.equal(crm.records[c].details.owner,ids[1]);
 s.orders.find(o=>o.id===a)!.stage="Завершён";
 assert.equal(queueCanDispatch(s,crm,monday),true);
 assert.equal(dispatchQueue(s,monday),1);
 assert.equal(crm.records[d].details.owner,ids[0]);
});

test("fixed route waits at capacity and cancellation immediately fills the slot",()=>{
 const {s,crm,ids,add}=setup();
 crm.config.routing={enabled:true,mode:"fixed",members:ids,fixed:ids[1],activeLimit:1};
 crm.config.people.forEach(p=>{p.workSchedule={days:[1,2,3,4,5,6,7],start:"00:00",end:"00:00"};});
 const a=add("A","2026-12-21T06:00:00Z"),b=add("B","2026-12-21T06:01:00Z");
 for(const employeeId of ids)applyCommand(s,{type:"setLineStatus",employeeId,status:"online"},admin);
 assert.equal(crm.records[a].details.owner,ids[1]);
 assert.equal(crm.records[b].details.owner,"");
 const canceled=crm.config.columns.find(x=>x.stage==="Отменён")!;
 applyCommand(s,{type:"moveCRM",id:a,column:canceled.id,reason:"Отказ клиента"},admin);
 assert.equal(crm.records[b].details.owner,ids[1]);
 assert.equal(activeOperatorLoads(s,crm).get(ids[1]),1);
 const core:Core={data:s,locked:false,signedIn:true,busy:false,error:"",notice:"",refresh:async()=>{},mutate:async()=>null};
 const html=renderToStaticMarkup(<RoutingEditor core={core} crm={crm} config={crm.config} patch={()=>{}}/>);
 assert.match(html,/Общий лимит/);
 assert.match(html,/Лимит достигнут/);
 assert.match(html,/Активные \/ лимит/);
});

test("workload counts manual and legacy assignments; closed and archived records do not count",()=>{
 const {s,crm,ids,add}=setup();
 const [a,b,c,d,e]=["A","B","C","D","E"].map((name,i)=>add(name,"2026-12-21T06:0"+i+":00Z"));
 crm.records[a].details.owner=ids[0];
 s.orders.find(o=>o.id===a)!.manager=crm.config.people[1].name;
 delete crm.records[b];s.orders.find(o=>o.id===b)!.manager=crm.config.people[0].name;
 for(const id of [c,d,e])crm.records[id].details.owner=ids[0];
 crm.records[c].details.archived=true;
 s.orders.find(o=>o.id===d)!.stage="Завершён";
 s.orders.find(o=>o.id===e)!.stage="Отменён";
 assert.equal(activeOperatorLoads(s,crm).get(ids[0]),2);
 assert.equal(activeOperatorLoads(s,crm).has(ids[1]),false);
 assert.equal(pendingOrders(s,crm).length,0);
 assert.equal(operatorLimit(crm,ids[0]),0);
 crm.config.routing!.activeLimit=2;assert.equal(operatorLimit(crm,ids[0]),2);
 crm.config.people[0].queueLimit=0;assert.equal(operatorLimit(crm,ids[0]),0);
 assert.equal(queueLimitSchema.safeParse(-1).success,false);
 assert.equal(queueLimitSchema.safeParse(1.5).success,false);
});

test("unattended queue tick before and after shift runs without any user and persists system audit once",async()=>{
 const {s,crm,ids,add}=setup();
 crm.config.routing!.activeLimit=1;
 const a=add("A","2026-12-21T06:00:00Z"),b=add("B","2026-12-21T06:01:00Z");
 for(const employeeId of ids)applyOperatorCommand(s,{type:"setLineStatus",employeeId,status:"online"},admin,monday-7200000);
 let saved=structuredClone(s),version=1,writes=0;
 const store={read:async()=>({data:structuredClone(saved),version}),compareAndSave:async(v:number,data:Snapshot)=>{
   if(v!==version)return false;saved=structuredClone(data);version++;writes++;return true;
 }};
 const {runQueueTick}=await import("../apps/core-api/application/queue-tick");
 assert.deepEqual(await runQueueTick(store,()=>monday-7200000),{assigned:0,attempts:1});
 assert.equal(writes,0);
 assert.deepEqual(await runQueueTick(store,()=>monday),{assigned:2,attempts:1});
 assert.equal(saved.crm!.records[a].details.owner,ids[0]);
 assert.equal(saved.crm!.records[b].details.owner,ids[1]);
 assert.equal(saved.audit[0].actorRole,"system");
 assert.equal(saved.audit[0].actorId,"system:operator-queue");
 assert.equal(saved.audit[0].created,new Date(monday).toISOString());
 assert.deepEqual(await runQueueTick(store,()=>monday+60000),{assigned:0,attempts:1});
 assert.equal(writes,1);
 assert.equal(operatorState(saved.crm!).assignments.length,2);
});

test("unattended tick recomputes eligibility and capacity after a concurrent operator goes on break",async()=>{
 const {s,crm,ids,add}=setup();
 crm.config.routing!.activeLimit=1;
 const a=add("A","2026-12-21T06:00:00Z"),b=add("B","2026-12-21T06:01:00Z");
 for(const employeeId of ids)applyOperatorCommand(s,{type:"setLineStatus",employeeId,status:"online"},admin,monday-7200000);
 let saved=structuredClone(s),version=1,attempts=0;
 const store={read:async()=>({data:structuredClone(saved),version}),compareAndSave:async(v:number,data:Snapshot)=>{
   attempts++;
   if(attempts===1){
     // Another request committed a break at the end of the previous shift.
     applyOperatorCommand(saved,{type:"setLineStatus",employeeId:ids[0],status:"break"},admin,monday-7000000);
     version++;return false;
   }
   if(v!==version)return false;saved=structuredClone(data);version++;return true;
 }};
 const {runQueueTick}=await import("../apps/core-api/application/queue-tick");
 assert.deepEqual(await runQueueTick(store,()=>monday),{assigned:1,attempts:2});
 assert.equal(saved.crm!.records[a].details.owner,ids[1]);
 assert.equal(saved.crm!.records[b].details.owner,"");
 assert.equal(operatorState(saved.crm!).assignments.length,1);
 assert.equal(lineStatus(saved.crm!,ids[0]),"break");
 assert.equal(saved.audit.filter(a=>a.actorRole==="system").length,1);
});

test("concurrent ticks that lose CAS do not duplicate writes, assignments or alerts",async()=>{
 const {s,ids,add}=setup();
 add("A","2026-12-21T06:00:00Z");
 applyOperatorCommand(s,{type:"setLineStatus",employeeId:ids[0],status:"online"},admin,monday-7200000);
 let saved=structuredClone(s),version=1,writes=0;
 const store={read:async()=>({data:structuredClone(saved),version}),compareAndSave:async(v:number,data:Snapshot)=>{
   if(v!==version)return false;saved=structuredClone(data);version++;writes++;return true;
 }};
 const {runQueueTick}=await import("../apps/core-api/application/queue-tick");
 const results=await Promise.all([runQueueTick(store,()=>monday),runQueueTick(store,()=>monday)]);
 assert.equal(results.reduce((n,r)=>n+r.assigned,0),1);
 assert.equal(writes,1);
 assert.equal(operatorState(saved.crm!).assignments.length,1);
 assert.equal(saved.audit.filter(a=>a.actorRole==="system").length,1);
});

test("unattended tick stops after bounded CAS conflicts and never commits phantom assignments",async()=>{
 const {s,ids,add}=setup();
 add("A","2026-12-21T06:00:00Z");
 applyOperatorCommand(s,{type:"setLineStatus",employeeId:ids[0],status:"online"},admin,monday-7200000);
 let attempts=0;
 const {runQueueTick}=await import("../apps/core-api/application/queue-tick");
 await assert.rejects(runQueueTick({read:async()=>({data:structuredClone(s),version:1}),compareAndSave:async()=>{attempts++;return false;}},()=>monday),/could not commit/);
 assert.equal(attempts,4);
 assert.equal(operatorState(s.crm!).assignments.length,0);
});

test("priority fill saturates the first operator then the second; FIFO overflow refills when capacity returns",()=>{
 const {s,crm,ids,add}=setup();
 crm.config.routing={enabled:true,mode:"priority_fill",members:ids,fixed:"",activeLimit:5};
 assert.equal(commandSchema.safeParse({type:"configureCRM",version:crm.version,config:crm.config}).success,true);
 const orders=Array.from({length:11},(_,i)=>add(String(i),new Date(monday-3600000+i*60000).toISOString()));
 for(const employeeId of ids)applyOperatorCommand(s,{type:"setLineStatus",employeeId,status:"online"},admin,monday-7200000);
 assert.equal(dispatchQueue(s,monday),10);
 assert.deepEqual(orders.map(id=>crm.records[id].details.owner),[...Array(5).fill(ids[0]),...Array(5).fill(ids[1]),""]);
 assert.equal(s.orders.find(o=>o.id===orders[10])!.stage,"Новая заявка");
 assert.equal(operatorState(crm).assignments[0].mode,"priority_fill");
 assert.equal(operatorState(crm).assignments[0].waitMinutes,51);
 s.orders.find(o=>o.id===orders[0])!.stage="Завершён";
 assert.equal(dispatchQueue(s,monday+60000),1);
 assert.equal(crm.records[orders[10]].details.owner,ids[0]);
 assert.equal(activeOperatorLoads(s,crm).get(ids[0]),5);
});

test("priority order is configurable and skips an unavailable or full member",()=>{
 const {s,crm,ids,add}=setup();
 crm.config.routing={enabled:true,mode:"priority_fill",members:[ids[1],ids[0]],fixed:"",activeLimit:1};
 for(const employeeId of ids)applyOperatorCommand(s,{type:"setLineStatus",employeeId,status:"online"},admin,monday-7200000);
 const a=add("A",new Date(monday-60000).toISOString()),b=add("B",new Date(monday).toISOString());
 assert.equal(dispatchQueue(s,monday),2);
 assert.equal(crm.records[a].details.owner,ids[1]);assert.equal(crm.records[b].details.owner,ids[0]);
 applyOperatorCommand(s,{type:"setLineStatus",employeeId:ids[1],status:"break"},admin,monday);
 s.orders.find(o=>o.id===a)!.stage="Завершён";
 const c=add("C",new Date(monday+1000).toISOString());
 assert.equal(dispatchQueue(s,monday+1000),0);assert.equal(crm.records[c].details.owner,"");
 applyOperatorCommand(s,{type:"setLineStatus",employeeId:ids[1],status:"online"},admin,monday+2000);
 assert.equal(crm.records[c].details.owner,ids[1]);
});

test("least loaded considers existing manual assignments and breaks ties by configured order",()=>{
 const {s,crm,ids,add}=setup();
 crm.config.routing={enabled:true,mode:"least_loaded",members:ids,fixed:"",activeLimit:3};
 const a=add("A",new Date(monday-180000).toISOString()),b=add("B",new Date(monday-120000).toISOString()),c=add("C",new Date(monday-60000).toISOString()),d=add("D",new Date(monday).toISOString());
 crm.records[a].details.owner=ids[0];
 for(const employeeId of ids)applyOperatorCommand(s,{type:"setLineStatus",employeeId,status:"online"},admin,monday-7200000);
 assert.equal(dispatchQueue(s,monday),3);
 assert.deepEqual([b,c,d].map(id=>crm.records[id].details.owner),[ids[1],ids[0],ids[1]]);
 const report=lineReportRows(crm,"2026-12-21","2026-12-21",at=>at.slice(0,10));
 assert.equal(report.assignments[0][3],"Наименее загруженному");assert.equal(report.assignments[0][4],0);
});
