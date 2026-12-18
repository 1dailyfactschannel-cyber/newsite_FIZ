"use client";
import type { Core } from '../../packages/api-client';
import { money, type Order } from '../../packages/contracts';
import { Button, Card, Empty, Table } from '../../packages/ui';
export function Finance({orders,core,onReplacement}:{orders:Order[];core:Core;onReplacement:()=>void}) {
 const paid=orders.filter(o=>o.payment==='Оплачено');
 return <><Card title="Совершённые покупки"><Table columns={['Заказ','Покупка','Сумма','Тариф']} rows={paid.map(o=>[o.id,o.product,money(o.amount),o.plan])}/>{!paid.length && <Empty text="Нет оплаченных покупок"/>}</Card><Card title="Тарифы и списания"><Table columns={['Заказ','Тариф','Следующее списание']} rows={paid.map(o=>[o.id,o.plan,o.nextBillingOn || 'Дата не назначена'])}/><p className="muted">Даты указывает оператор. Автоматическое списание не подключено.</p></Card><Card title="Фискальные накопители">{paid.length ? paid.map(o=><div className="list-item stack" key={o.id}><strong>{o.product} · {o.id}</strong><span>Окончание срока: {o.fiscalExpiresOn || 'Дата не указана'}</span><label>Напомнить о замене<select value={o.reminderDays ?? 0} onChange={e=>void core.mutate({type:'setFiscalReminder',id:o.id,days:Number(e.target.value)})}>{[0,7,14,30,60,90].map(n=><option key={n} value={n}>{n ? `За ${n} дней`:'Не напоминать'}</option>)}</select></label></div>) : <Empty text="Нет оплаченных заказов"/>}<Button variant="secondary" onClick={onReplacement}>Заявка на замену ФН</Button></Card></>;
}
