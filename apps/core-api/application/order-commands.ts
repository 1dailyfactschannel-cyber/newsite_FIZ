import { type Command, type Snapshot } from "../../../packages/contracts";
import { assertCatalogRevision, catalogQuote, planAvailable } from "../../../packages/contracts/catalog";
import { allProducts } from "../../../packages/contracts/catalog-items";
import { getCRM } from "../../../packages/contracts/crm-view";
import { financeAmounts } from "../../../packages/contracts/finance";
import type { Identity } from "../../../packages/contracts/identity";
import { stockKitForSelection } from "../../../packages/contracts/inventory";
import { ops } from "../../../packages/contracts/operations";
import { selectedBank } from "../domain/banking";
import { move } from "../domain/crm";
import { appendHistory, now } from "../domain/rules";
import { find, ref, uid, type CommandResult } from "./command-helpers";
import { customerForAccount, ownsOrder } from "./customer-ownership";
type LocalCommand = Extract<Command, { type: "createOrder" | "moveOrder" | "updatePayment" }>;
export function applyOrderCommands(s: Snapshot, c: LocalCommand, actor?: Identity): CommandResult {
  let entity: string, action: string;
  switch (c.type) {
    case "createOrder": {
      const account = actor?.role === "customer" ? actor : undefined;
      const email = c.email.trim().toLowerCase();
      const existing =
        c.requestId &&
        s.orders.find(
          (o) => o.applicationRequestId === c.requestId && (account ? ownsOrder(s, o, account) : o.email === email),
        );
      if (existing) return { id: existing.id };
      if (c.catalogRevision !== undefined) assertCatalogRevision(s, c.catalogRevision);
      const bank = selectedBank(s, c.bankId, c.bankVersion);
      const plan = find(s.plans, c.planId);
      if (!planAvailable(plan, c.productId)) throw new Error("Тариф больше недоступен для выбранного продукта");
      const q = catalogQuote(s, c.productId, c.quantity, c.extras);
      // Never resolve an authenticated customer's identity by unverified contact email.
      const found = account ? customerForAccount(s, account) : s.customers.find((x) => x.email === email);
      const customerId = found?.id || uid();
      if (!found)
        s.customers.push({
          id: customerId,
          name: c.customer,
          email: account?.email.toLowerCase() ?? email,
          city: c.city || "",
          ...(account ? { accountId: account.id } : {}),
        });
      else if (account && !found.accountId) found.accountId = account.id;
      entity = ref("POS");
      action = "Создан заказ";
      s.orders.unshift({
        bank,
        requiresInvoice: true,
        applicationRequestId: c.requestId,
        id: entity,
        customer: found?.name || c.customer,
        customerId,
        email,
        city: c.city || "",
        ...(c.phone ? { contactName: c.customer } : {}),
        ...q,
        stockKit: stockKitForSelection(c.productId, c.extras, s),
        productId: c.productId,
        productKind: allProducts(s).find((p) => p.id === c.productId)!.kind,
        quantity: c.quantity,
        monthlyPrice: plan.price,
        plan: plan.name + " · v" + plan.version,
        stage: "Новая заявка",
        payment: "Не оплачено",
        delivery: c.extras.includes("delivery") ? "Не отправлено" : "Не требуется",
        manager: "Не назначен",
        created: now(),
        history: appendHistory("[]", "Заявка оформлена"),
      });
      break;
    }
    case "moveOrder": {
      const order = find(s.orders, c.id);
      move(s, order, getCRM(s).config.columns.find((x) => x.stage === c.stage)!.id);
      entity = order.id;
      action = "Этап: " + c.stage;
      break;
    }
    case "updatePayment": {
      const order = find(s.orders, c.id);
      entity = order.id;
      if (
        c.payment === "Оплачено" &&
        order.payment !== "Оплачено" &&
        order.requiresInvoice &&
        !s.ops?.invoices.some((i) => i.order === order.id)
      )
        throw new Error("Сначала выставьте счёт");
      if (c.payment === "Оплачено" && order.stage === "Отменён") throw new Error("Заявка отменена");
      if (s.ops?.settlements?.[order.id] !== undefined && order.payment !== c.payment)
        throw new Error("Используйте операции оплаты в разделе Финансы");
      if (order.payment === c.payment) return { id: order.id };
      if (c.payment === "Возврат" && order.payment !== "Оплачено") throw new Error("Нет суммы для возврата");
      if (c.payment === "Не оплачено" && order.payment === "Оплачено")
        throw new Error("Используйте операции оплаты в разделе Финансы");
      action = "Оплата: " + c.payment;
      if (order.payment !== c.payment) {
        const ledger = (s.ops ??= ops(s));
        ledger.payments.unshift({
          order: order.id,
          at: now(),
          status: c.payment,
          source: "legacy",
          amount: financeAmounts(s, order).total,
        });
        if (s.crm?.records[order.id]) delete s.crm.records[order.id].undo;
      }
      order.payment = c.payment;
      order.history = appendHistory(order.history, action);
      break;
    }
  }
  return { entity, action };
}
