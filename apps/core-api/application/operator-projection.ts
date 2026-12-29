import type { Order, Snapshot } from "../../../packages/contracts";
import type { Identity } from "../../../packages/contracts/identity";
import { defaults, type RecordData } from "../../../packages/contracts/crm";
import { getCRM, record, validateMove, formsReviewed } from "../../../packages/contracts/crm-view";
import { accessForEmployee } from "../../../packages/contracts/operator-access";
import {
  activeOperatorLoads,
  operatorLimit,
  lineDay,
  operatorState,
} from "../../../packages/contracts/operator-routing";
import { ops } from "../../../packages/contracts/operations";
import { activeOperator, scopedOrder } from "../domain/operator-access";
import { newWorkspace } from "../domain/empty-workspace";
import { eligibleTemplates } from "../domain/document-sets";

export function operatorProjection(s: Snapshot, actor: Identity): Snapshot {
  const base = newWorkspace(),
    crm = getCRM(s),
    employee = activeOperator(s, actor);
  if (!employee || actor.mustChange) return base;
  const access = accessForEmployee(crm.config, employee),
    rights = access.sections,
    actions = access.actions;
  const sales = rights.includes("Заявки"),
    finance = rights.includes("Финансы"),
    documents = rights.includes("Документы"),
    ledger = ops(s);
  const scope = s.orders.filter((o) => scopedOrder(s, o, employee, access));
  const ids = new Set(scope.map((o) => o.id)),
    bankIds = new Set(scope.map((o) => o.bank?.id)),
    customerIds = new Set(scope.flatMap((o) => (o.customerId ? [o.customerId] : [])));
  const safeDeviceCustomers = new Set(
    [...customerIds].filter((id) => s.orders.every((o) => o.customerId !== id || ids.has(o.id))),
  );
  const orderView = (o: Order): Order => ({
    id: o.id,
    customer: o.customer,
    email: o.email,
    city: o.city,
    contactName: o.contactName,
    customerId: o.customerId,
    requiresInvoice: o.requiresInvoice,
    product: o.product,
    plan: o.plan,
    quantity: o.quantity,
    services: o.services,
    stage: o.stage,
    payment: finance ? o.payment : "Недоступно",
    delivery: o.delivery,
    manager: o.manager,
    created: o.created,
    history: "[]",
    amount: finance ? o.amount : 0,
    ...(sales ? { shipmentTracking: o.shipmentTracking, productKind: o.productKind } : {}),
    ...(documents ? { bank: o.bank } : {}),
    ...(finance
      ? {
          monthlyPrice: o.monthlyPrice,
          paymentMethod: o.paymentMethod,
          nextBillingOn: o.nextBillingOn,
          fiscalExpiresOn: o.fiscalExpiresOn,
          warrantyExpiresOn: o.warrantyExpiresOn,
          licenseExpiresOn: o.licenseExpiresOn,
          ofdExpiresOn: o.ofdExpiresOn,
          subscriptionState: o.subscriptionState,
          licenseState: o.licenseState,
        }
      : {}),
  });
  const orderContext = sales || finance || documents;
  const orderRows = orderContext ? scope.map(orderView) : [];
  const reportRows = rights.includes("Отчёты")
    ? [...new Set(scope.map((o) => o.stage))].map((stage) => {
        const rows = scope.filter((o) => o.stage === stage);
        return {
          stage,
          count: rows.length,
          ...(finance ? { amount: rows.reduce((sum, o) => sum + o.amount, 0) } : {}),
        };
      })
    : [];
  const projectedConfig = {
    ...defaults(),
    people: [employee],
    roles: crm.config.roles.filter((r) => r.name === employee.role),
    columns: crm.config.columns,
    priorities: crm.config.priorities,
    defaultPriority: crm.config.defaultPriority,
    blocks: [],
    fields: [],
    timezone: crm.config.timezone,
    theme: crm.config.theme,
    departments: [employee.department],
    rules: [],
    filters: [],
    registry: [],
    routing: undefined,
  };
  const recordView = (o: Order): RecordData => {
    const r = crm.records[o.id] ?? record(o, crm.config);
    const d = r.details;
    return {
      details: {
        owner: orderContext ? d.owner : "",
        priority: orderContext ? d.priority : "",
        due: orderContext ? d.due : "",
        phone: orderContext ? d.phone : "",
        bankStatus: documents ? d.bankStatus : "",
        watchers: "",
        tags: "",
        delivery: orderContext ? d.delivery : "",
        tracking: "",
        serial: "",
        inn: "",
        values: {},
        archived: d.archived,
      },
      items: r.items.filter(
        (i) => (sales && i.kind === "Комментарий") || (rights.includes("Задачи") && i.kind === "Задача"),
      ),
      column: orderContext ? r.column : undefined,
      entered: orderContext ? r.entered : "",
      updated: orderContext ? r.updated : "",
      source: orderContext ? r.source : "",
      log: [],
      revision: r.revision,
    };
  };
  const allowedMoves = Object.fromEntries(
    (actions.includes("move") ? scope : []).map((o) => [
      o.id,
      crm.config.columns
        .filter((c) => {
          try {
            validateMove(s, o, c.id, employee.role);
            return true;
          } catch {
            return false;
          }
        })
        .map((c) => c.id),
    ]),
  );
  const today = lineDay(new Date().toISOString(), crm.config.timezone);
  const queue = actions.includes("queue")
    ? {
        active: activeOperatorLoads(s, crm).get(employee.id) ?? 0,
        limit: operatorLimit(crm, employee.id),
        assignedToday: operatorState(crm).assignments.filter(
          (a) => a.employeeId === employee.id && lineDay(a.at, crm.config.timezone) === today,
        ).length,
      }
    : undefined;
  return {
    ...base,
    operator: {
      queue,
      employeeId: employee.id,
      name: employee.name,
      role: employee.role,
      rights,
      access,
      allowedMoves,
      reportRows,
      bankReadyIds: actions.includes("bankStatus")
        ? scope
            .filter((o) => o.payment === "Оплачено" && o.stage !== "Отменён" && formsReviewed(s, o.id))
            .map((o) => o.id)
        : [],
    },
    orders: orderRows,
    notificationEvents: s.notificationEvents?.filter(
      (n) =>
        !!n.orderId &&
        ids.has(n.orderId) &&
        (n.category === "Документы"
          ? documents
          : n.category === "Финансы" || n.category === "Сроки"
            ? finance
            : n.category === "Поддержка"
              ? rights.includes("Сервис")
              : sales),
    ),
    documents: documents ? s.documents.filter((d) => ids.has(d.orderId)) : [],
    banks: actions.includes("sendDocuments") ? s.banks.filter((b) => bankIds.has(b.id)) : [],
    documentSets: actions.includes("sendDocuments")
      ? s.documentSets.filter((f) => bankIds.has(f.bankId) && f.active)
      : [],
    bankTemplates: actions.includes("sendDocuments")
      ? s.banks.filter((b) => bankIds.has(b.id)).flatMap((b) => eligibleTemplates(s, b.id))
      : [],
    customers: rights.includes("Клиенты")
      ? s.customers
          .filter((c) => customerIds.has(c.id))
          .map((c) => ({ id: c.id, name: c.name, email: c.email, city: c.city }))
      : [],
    devices: rights.includes("Устройства")
      ? s.devices.filter((d) => !!d.customerId && safeDeviceCustomers.has(d.customerId))
      : [],
    tickets: rights.includes("Сервис") ? s.tickets.filter((t) => ids.has(t.orderId)) : [],
    crm: {
      config: projectedConfig,
      version: crm.version,
      previous: [],
      records: Object.fromEntries(
        scope
          .filter(
            (o) =>
              orderContext || (rights.includes("Задачи") && crm.records[o.id]?.items.some((i) => i.kind === "Задача")),
          )
          .map((o) => [o.id, recordView(o)]),
      ),
      alerts: sales ? crm.alerts.filter((a) => ids.has(a.order)).map((a) => ({ ...a, body: "Обновление заявки" })) : [],
      operators: {
        history: (crm.operators?.history ?? []).filter((e) => e.employeeId === employee.id),
        assignments: sales
          ? (crm.operators?.assignments ?? []).filter((a) => a.employeeId === employee.id && ids.has(a.orderId))
          : [],
      },
    },
    ...(finance
      ? {
          ops: {
            ...ops(base),
            invoices: ledger.invoices.filter((i) => ids.has(i.order)),
            payments: ledger.payments.filter((i) => ids.has(i.order)),
            settlements: Object.fromEntries(Object.entries(ledger.settlements ?? {}).filter(([id]) => ids.has(id))),
          },
        }
      : {}),
  };
}
