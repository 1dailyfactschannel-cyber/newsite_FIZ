import {test} from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {CustomerSettings} from "../apps/customer-portal/customer-tools";
import {commandSchema} from "../apps/core-api/presentation/validation";
import {seed} from "./fixtures/seed";
import type {Core} from "../packages/api-client";
const profile={fullName:"",birthDate:"",phone:"",email:"customer@example.com",telegram:"",max:"",company:"",notifyEmail:true};
const core:Core={data:{...structuredClone(seed),profile},busy:false,error:"",notice:"",locked:false,signedIn:true,refresh:async()=>{},mutate:async()=>null};
test("customer notification settings select a month initially and persist a validated period",()=>{
 const html=renderToStaticMarkup(<CustomerSettings core={core}/>);
 assert.match(html,/value="30" selected="">За 1 месяц/);
 assert.match(html,/Окончание гарантии/);
 const saved=renderToStaticMarkup(<CustomerSettings core={{...core,data:{...core.data!,profile:{...profile,serviceReminderDays:60}}}}/>);
 assert.match(saved,/value="60" selected="">За 60 дней/);
 assert.equal(commandSchema.safeParse({type:"saveProfile",profile:{...profile,serviceReminderDays:60}}).success,true);
 assert.equal(commandSchema.safeParse({type:"saveProfile",profile:{...profile,serviceReminderDays:10000}}).success,false);
});
