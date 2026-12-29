import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { seed, fixtureDefaults } from "./fixtures/seed";
import { type Core } from "../packages/api-client";
import { getCRM, rowFor } from "../packages/contracts/crm-view";
import { operatorAccountId, type Identity } from "../packages/contracts/identity";
import { project } from "../apps/core-api/application/access";
import { applyCommand } from "../apps/core-api/application/commands";
import { noticeFeed, operatorNotificationCategories } from "../packages/contracts/notifications";
import { Badge, Shell } from "../packages/ui";
import { NotificationCenter } from "../packages/ui/notification-center";
import { groups, Profile, SearchAll } from "../apps/admin-portal/crm/menu";
import { Board } from "../apps/admin-portal/crm/board";
import { Deal } from "../apps/admin-portal/crm/detail";
import { DealSidebar } from "../apps/admin-portal/crm/deal-sidebar";
import { Dashboard } from "../apps/admin-portal/operations/desk";
import { Tasks } from "../apps/admin-portal/operations/tasks";
import { Customers } from "../apps/admin-portal/operations/customers";
import { Devices } from "../apps/admin-portal/operations/devices";
import { Stock } from "../apps/admin-portal/operations/business";
import { Finance } from "../apps/admin-portal/operations/finance";
import { Reports } from "../apps/admin-portal/operations/reports";
import { Lifecycle } from "../apps/admin-portal/operations/lifecycle";
import { BanksManager } from "../apps/admin-portal/banks";
import { DocumentsWorkspace } from "../apps/admin-portal/documents";
import { CatalogManager } from "../apps/admin-portal/catalog-manager";
import { ContentManager, PlansManager, PartnersManager } from "../apps/admin-portal/content";
import { Settings } from "../apps/admin-portal/crm/settings";
import { OperatorOrders } from "../apps/admin-portal/operator-workspace";
import type {ReactNode} from "react";

const noop=()=>{};
const coreFor=(data=structuredClone(seed)):Core=>({data,busy:false,error:"",notice:"",locked:false,signedIn:true,refresh:async()=>{},mutate:async()=>null});
test("admin navigation retains bank templates and uses the role-scoped logout endpoint",()=>{
  const core=coreFor(),crm=getCRM(core.data!);
  assert.ok(groups.find(g=>g.root==="devices")?.links.includes("documents"));
  const profile=renderToStaticMarkup(<Profile c={crm.config} count={4} crm={crm} core={core}/>);
  assert.match(profile,/action="\/api\/auth\/logout"/);
  assert.match(profile,/name="role" value="admin"/);
  assert.doesNotMatch(profile,/signout-with-chatgpt/);
  const search=renderToStaticMarkup(<SearchAll rows={[]} core={core}/>);
  assert.match(search,/role="search"/);
  assert.match(search,/aria-label="Глобальный поиск"/);
  const shell=renderToStaticMarkup(<Shell active="/admin" core={core} identity="CRM" nav={[]} page="deals" onPage={noop} title="Заявки" subtitle="" sidebarFooter={<Profile c={crm.config} count={4} crm={crm} core={core}/>} compactHeader>Заявки</Shell>);
  assert.doesNotMatch(shell,/avatar mini/);
});
test("status colors distinguish partial and unpaid orders from paid orders",()=>{
  for(const [label,color] of [["Частично оплачено","amber"],["Не оплачено","amber"],["Оплачено","green"],["Отклонено","red"],["В пути","blue"]]){
    assert.match(renderToStaticMarkup(<Badge>{label}</Badge>),new RegExp("badge "+color));
  }
});
test("all owner workspace modules render with the common component system",()=>{
  const core=coreFor(),s=core.data!,crm=getCRM(s),time=Date.now(),rows=s.orders.map(o=>rowFor(s,o,crm,time));
  const screens:Record<string,ReactNode>={
    dashboard:<Dashboard core={core} rows={rows} time={time} onCreate={noop}/>,
    deals:<Board core={core} rows={rows} c={crm.config} open={noop} filter="all" setFilter={noop} operators={[]} setOperators={noop} go={noop} search="" setSearch={noop} view="board" setView={noop}/>,
    tasks:<Tasks core={core} time={time} go={noop}/>, clients:<Customers core={core} rows={rows}/>,
    devices:<Devices core={core}/>, stock:<Stock core={core}/>, finance:<Finance core={core}/>, lifecycle:<Lifecycle core={core}/>,
    banks:<BanksManager core={core}/>, documents:<DocumentsWorkspace core={core}/>, catalog:<CatalogManager core={core}/>,
    extras:<CatalogManager core={core} services/>, plans:<PlansManager core={core}/>, partners:<PartnersManager core={core}/>,
    news:<ContentManager core={core} kind="news"/>, docs:<ContentManager core={core} kind="docs"/>,
    ...Object.fromEntries(["reports","reports-sales","reports-team","reports-products","reports-finance","reports-service","reports-stock"].map(page=>[page,<Reports key={page} core={core} rows={rows} page={page} now={time}/>])),
    ...Object.fromEntries(["layout","board","priorities","filters","rules","queue","staff","roles","prefs","profile","personal","alerts","serviceBoard"].map(page=>[page,<Settings key={page} core={core} crm={crm} page={page}/>])),
    ...(rows[0]?{record:<Deal row={rows[0]} c={crm.config} core={core} tab="Обзор" go={noop}/>,sidebar:<DealSidebar data={s} row={rows[0]} core={core} onDocuments={noop}/>}:{})
  };
  for(const [name,node] of Object.entries(screens)){
    const markup=renderToStaticMarkup(node);
    assert.ok(markup.length>100,name+" should render controls");
  }
});
test("operator document-only notification feed and direct record views remain role-scoped",()=>{
  const s=structuredClone(seed);s.orders=[];s.documents=[];s.crm=undefined;
  const owner:Identity={id:"qa",role:"admin",email:"owner@example.test",mustChange:false};
  const operator:Identity={id:operatorAccountId("u1"),role:"operator",email:"operator@example.test",mustChange:false};
  const config=fixtureDefaults();
  config.roles.find(r=>r.id==="sales")!.access={scope:"own",sections:["Документы"],actions:["sendDocuments"]};
  applyCommand(s,{type:"configureCRM",version:0,config},owner);
  const {id}=applyCommand(s,{type:"createOrder",bankId:"north",bankVersion:1,productId:"pos3",planId:"start",customer:"Test account",email:"qa@example.test",quantity:1,extras:[]},owner);
  const record=s.crm!.records[id];
  applyCommand(s,{type:"editCRM",id,revision:record.revision,details:{...record.details,owner:"u1"},reason:"QA fixture"},owner);
  applyCommand(s,{type:"assignBankTemplate",orderId:id,templateId:"north-1",version:1},owner);
  const view=project(s,operator);
  assert.deepEqual(operatorNotificationCategories(view.operator!.rights),["Документы"]);
  view.notificationCenter=noticeFeed(view,[],{read:[],muted:[]},"operator");
  assert.ok(view.notificationCenter.length>0);
  assert.ok(view.notificationCenter.every(n=>n.category==="Документы"));
  const core=coreFor(view);
  const markup=renderToStaticMarkup(<OperatorOrders core={core} section="Документы" selectedId={id}/>);
  assert.match(markup,/Отправить|Документы/);
  assert.doesNotMatch(markup,/Выставить счёт|Добавить комментарий/);
  const prohibited=renderToStaticMarkup(<OperatorOrders core={core} section="Финансы" selectedId={id}/>);
  assert.match(prohibited,/нет доступа/);
  assert.match(renderToStaticMarkup(<OperatorOrders core={core} section="Документы" selectedId="missing"/>),/Заявка недоступна/);
  const center=renderToStaticMarkup(<NotificationCenter core={core} role="operator" orderHref={n=>"#documents/"+n.orderId}/>);
  assert.match(center,/#documents\//);
  assert.doesNotMatch(center,/<option[^>]*>Финансы<\/option>/);
});
