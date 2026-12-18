import { test } from "node:test";
import assert from "node:assert/strict";
import { seed } from "../apps/core-api/infrastructure/seed";
import { applyCommand } from "../apps/core-api/application/commands";

test("переписка, прочтение и оценка закрытого обращения", () => {
 const s = structuredClone(seed); const t = s.tickets[0];
 applyCommand(s,{type:"sendTicketMessage",id:t.id,text:"Нужна помощь",attachment:""});
 assert.equal(t.messages?.at(-1)?.text,"Нужна помощь");
 assert.throws(()=>applyCommand(s,{type:"rateTicket",id:t.id,rating:5,comment:""}));
 t.status="Закрыта";
 assert.throws(()=>applyCommand(s,{type:"sendTicketMessage",id:t.id,text:"Сообщение",attachment:""}));
 applyCommand(s,{type:"rateTicket",id:t.id,rating:5,comment:"Спасибо"});
 assert.equal(t.rating,5);
});

test('сроки, уведомление ФН и выдача файла', () => {
 const s=structuredClone(seed), o=s.orders[0];
 applyCommand(s,{type:'setOrderDates',id:o.id,nextBillingOn:'2027-01-15',fiscalExpiresOn:'2027-01-01'});
 applyCommand(s,{type:'setFiscalReminder',id:o.id,days:30});
 assert.equal(o.reminderDays,30);
 applyCommand(s,{type:'publishFinalDocument',orderId:o.id,title:'Чек',file:{url:'/api/media/abcd',name:'receipt.pdf',kind:'receipt'}});
 assert.equal(s.documents[0].customer,o.customer); assert.equal(s.documents[0].status,'Принят');
});
