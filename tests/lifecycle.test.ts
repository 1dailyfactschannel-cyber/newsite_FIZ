import {test} from "node:test";
import assert from "node:assert/strict";
import {seed} from "./fixtures/seed";
import {applyCommand} from "../apps/core-api/application/commands";
import {permitted,project} from "../apps/core-api/application/access";
import {commandSchema} from "../apps/core-api/presentation/validation";
import {lifecycleAlerts} from "../packages/contracts/lifecycle";
import {paymentLedgerTotals} from "../packages/contracts/finance";
import {ops} from "../packages/contracts/operations";
import type {Identity} from "../packages/contracts/identity";
function setup(){
 const s=structuredClone(seed),o=s.orders[0];o.payment="Оплачено";o.stage="Завершён";o.monthlyPrice=1990;
 const c={type:"configureService" as const,id:o.id,revision:0,subscriptionState:"active" as const,nextBillingOn:"2027-01-31",licenseState:"active" as const,licenseExpiresOn:"2027-01-25",fiscalExpiresOn:"2027-01-20",ofdExpiresOn:"2027-01-15"};
 const run=(input:unknown)=>applyCommand(s,commandSchema.parse(input));
 return {s,o,c,run};
}
test("service configuration and reminders track revision, completion, dates and dismissal",()=>{
 const {s,o,c,run}=setup();run(c);assert.equal(o.licenseRef,"LIC-"+o.id);assert.equal(o.serviceRevision,1);assert.throws(()=>run(c),/изменились/);
 assert.equal(lifecycleAlerts([o],"2027-01-25").length,4);
 run({type:"dismissServiceReminder",id:o.id,kind:"license",date:c.licenseExpiresOn});assert.equal(lifecycleAlerts([o],"2027-01-25").length,3);
 run({...c,revision:1,licenseExpiresOn:"2027-02-01"});assert.equal(lifecycleAlerts([o],"2027-01-25").length,4);
 assert.throws(()=>run({type:"dismissServiceReminder",id:o.id,kind:"license",date:c.licenseExpiresOn}),/изменился/);
 o.stage="Отменён";assert.equal(lifecycleAlerts(s.orders.filter(x=>x.id===o.id),"2027-01-25").length,0);
});
test("billing anchor survives short month; paused subscriptions cannot renew; demo payments remain test",()=>{
 const {s,o,c,run}=setup();o.paymentMethod="demo_online";run(c);
 run({type:"renew",id:o.id,date:"2027-01-31"});assert.equal(o.nextBillingOn,"2027-02-28");
 run({type:"renew",id:o.id,date:"2027-02-28"});assert.equal(o.nextBillingOn,"2027-03-31");
 assert.equal(ops(s).payments[0].source,"demo");assert.equal(paymentLedgerTotals(s,ops(s).payments.filter(p=>p.order===o.id&&p.status==="Подписка")).subscriptions,0);
 run({...c,revision:3,subscriptionState:"paused",nextBillingOn:"2027-03-31"});assert.throws(()=>run({type:"renew",id:o.id,date:"2027-03-31"}),/приостановлена/);
});
test("SoftPOS excludes physical services and customers cannot configure or dismiss чужие",()=>{
 const {s,o,c,run}=setup();o.product="PayMob для Android";assert.throws(()=>run(c),/онлайн-кассе/);run({...c,fiscalExpiresOn:"",ofdExpiresOn:""});
 const other:Identity={id:"outsider",email:"outsider@example.com",role:"customer",mustChange:false};
 assert.equal(permitted(s,other,c),false);assert.equal(permitted(s,other,{type:"dismissServiceReminder",id:o.id,kind:"license",date:c.licenseExpiresOn}),false);
 assert.equal(lifecycleAlerts(project(s,other).orders,"2027-01-25").length,0);
 assert.equal(lifecycleAlerts([o],"2027-01-25").length,2);
});

test("equipment dates are revision-safe, customer reminder period defaults to 30 and can be changed",()=>{
 const {s,o,run}=setup();const set={type:"setEquipmentDates" as const,id:o.id,revision:0,fiscalExpiresOn:"2027-01-20",warrantyExpiresOn:"2027-01-25"};
 const profile={fullName:"",birthDate:"",phone:"",email:o.email,telegram:"",max:"",company:"",notifyEmail:true};
 run(set);assert.equal(o.warrantyExpiresOn,"2027-01-25");assert.throws(()=>run(set),/изменились/);
 assert.equal(lifecycleAlerts([o],"2026-12-28",true,{customer:profile}).length,2);
 assert.equal(lifecycleAlerts([o],"2026-12-28",true,{customer:{...profile,serviceReminderDays:7}}).length,0);
 assert.equal(lifecycleAlerts([o],"2026-12-28",true,{customer:{...profile,notifyWarranty:false}}).length,1);
 assert.equal(lifecycleAlerts([o],"2026-12-28",false,{customer:{...profile,notifyWarranty:false}}).length,2);
 const outsider:Identity={id:"outsider",email:"outsider@example.com",role:"customer",mustChange:false};
 assert.equal(permitted(s,outsider,set),false);
 assert.equal(permitted(s,outsider,{type:"dismissServiceReminder",id:o.id,kind:"warranty",date:set.warrantyExpiresOn}),false);
 run({type:"dismissServiceReminder",id:o.id,kind:"warranty",date:set.warrantyExpiresOn});
 assert.equal(lifecycleAlerts([o],"2026-12-28",true,{customer:profile}).length,1);
 run({...set,revision:1,warrantyExpiresOn:"2027-01-26"});assert.equal(lifecycleAlerts([o],"2026-12-28",true,{customer:profile}).length,2);
 assert.throws(()=>run({type:"dismissServiceReminder",id:o.id,kind:"warranty",date:set.warrantyExpiresOn}),/изменился/);
 o.product="PayMob для Android";assert.throws(()=>run({...set,revision:2}),/недоступны/);
});
test("individual passport warranty overrides order default, returned passports excluded, distinct dates can be read independently",()=>{
 const {s,o,run}=setup();o.quantity=2;
 run({type:"setEquipmentDates",id:o.id,revision:0,fiscalExpiresOn:"",warrantyExpiresOn:"2027-01-31"});
 const d={...s.devices[0],orderId:o.id,customerId:o.customerId,id:"device-a",warranty:"2027-01-15"};
 const d2={...d,id:"device-b",serial:"serial-b",warranty:""};
 s.devices=[d,d2,{...d,id:"returned",warranty:"2026-12-15",returnedAt:"2026-12-20"}];
 const alerts=()=>lifecycleAlerts([o],"2027-01-10",true,{devices:s.devices});
 assert.deepEqual(alerts().map(a=>a.date),["2027-01-15","2027-01-31"]);
 run({type:"dismissServiceReminder",id:o.id,kind:"warranty",date:"2027-01-15"});
 assert.deepEqual(alerts().map(a=>a.date),["2027-01-31"]);
 run({type:"dismissServiceReminder",id:o.id,kind:"warranty",date:"2027-01-31"});assert.equal(alerts().length,0);
 assert.throws(()=>run({type:"dismissServiceReminder",id:o.id,kind:"warranty",date:"2026-12-15"}),/изменился/);
});
