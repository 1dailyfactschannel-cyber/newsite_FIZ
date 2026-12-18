import {test} from "node:test";
import assert from "node:assert/strict";
import {seed} from "../apps/core-api/infrastructure/seed";
import {defaults} from "../packages/contracts/crm";
import {record,moveIssue} from "../packages/contracts/crm-view";
import {compareDetails,mergeDetails} from "../apps/admin-portal/crm/draft";
test("Merging a stale draft preserves unrelated server changes and resolves custom fields independently",()=>{
 const base=record(seed.orders[0],defaults()).details;
 const local={...base,phone:"local",tags:"Новая",values:{x:"local"}};
 const remote={...base,phone:"remote",inn:"1234567890",values:{x:"remote",y:"keep"}};
 const changes=compareDetails(base,local,remote);
 assert.deepEqual(changes.filter(x=>x.conflict).map(x=>x.key),["phone","values.x"]);
 const merged=mergeDetails(base,local,remote,["phone"]);
 assert.equal(merged.phone,"remote");assert.equal(merged.inn,"1234567890");assert.equal(merged.tags,"Новая");assert.deepEqual(merged.values,{x:"local",y:"keep"});
});
test("Transition preview rejects skipped stages and allows the adjacent one",()=>{
 const s=structuredClone(seed),o=s.orders[1];
 assert.match(moveIssue(s,o,"s3"),/соседний/);
 assert.equal(moveIssue(s,o,"s1"),"");
});
