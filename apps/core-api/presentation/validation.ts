import { notificationCategories } from "../../../packages/contracts/notifications";
import { deliveryStatuses } from "../../../packages/contracts/logistics";
import { subscriptionStates, licenseStates, serviceKinds } from "../../../packages/contracts/lifecycle";
import { operatorCommands } from "../../../packages/contracts/operator-routing";
import { operationCommands } from "../../../packages/contracts/operations";
import { crmCommands } from "../../../packages/contracts/crm";
import { z } from "zod";
import { stages, ticketStages, ticketKinds } from "../../../packages/contracts";
const small = z.string().trim().min(1).max(200);
const optional = z.string().max(2000);
const id = z.string().max(100);
const article = z.object({
  id,
  kind: z.enum(["news", "docs"]),
  title: small,
  category: small,
  summary: optional,
  body: z.string().max(150000),
  status: z.enum(["draft", "published"]),
  cover: z.string().regex(/^(|\/api\/media\/[a-f0-9-]+)$/),
  updated: z.string(),
  position: z.number().int().min(0),
});
const partner = z.object({
  id,
  name: small,
  city: small,
  address: optional,
  schedule: optional,
  services: optional,
  price: optional,
  fieldService: z.boolean(),
  status: z.enum(["На проверке", "Документы", "Ожидает оплату", "Аккредитован", "Приостановлен"]),
  email: z.string().email(),
});
const revision = z.number().int().nonnegative();
const productIds = z
  .array(small)
  .min(1)
  .max(100)
  .refine((ids) => new Set(ids).size === ids.length);
const docRef = { id: small, revision };
const date = z
  .string()
  .refine(
    (v) =>
      v === "" ||
      (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v),
  );
export const commandSchema = z.discriminatedUnion("type", [
  ...crmCommands,
  ...operationCommands,
  ...operatorCommands,
  z.object({ type: z.literal("savePrice"), id: small, price: z.number().int().min(0).max(10000000) }),
  z.object({
    type: z.literal("saveCatalogModel"),
    revision,
    model: z.object({
      id: z.string().regex(/^[a-z0-9-]{0,80}$/),
      name: small,
      title: small,
      description: z.string().max(2000),
      photo: z.string().regex(/^(|\/api\/media\/[a-f0-9-]+)$/),
      kind: z.literal("physical"),
      specs: z
        .array(z.object({ label: small, value: small }))
        .max(30)
        .optional(),
    }),
    price: z.number().int().min(0).max(10000000).nullable(),
    active: z.boolean(),
  }),
  z.object({
    type: z.literal("saveCatalogService"),
    revision,
    service: z.object({ id: z.string().regex(/^[a-z0-9-]{0,80}$/), name: small, scope: z.enum(["physical", "all"]) }),
    price: z.number().int().min(0).max(10000000).nullable(),
    active: z.boolean(),
  }),
  z.strictObject({
    type: z.literal("saveCatalogItem"),
    id: small,
    price: z.number().int().min(0).max(10000000).nullable(),
    active: z.boolean(),
    revision,
  }),
  z.object({
    type: z.literal("configureService"),
    id: small,
    revision: z.number().int().nonnegative(),
    subscriptionState: z.enum(subscriptionStates),
    nextBillingOn: date,
    licenseState: z.enum(licenseStates),
    licenseExpiresOn: date,
    fiscalExpiresOn: date,
    ofdExpiresOn: date,
  }),
  z.object({
    type: z.literal("saveShipmentTracking"),
    orderId: small,
    movementId: small,
    revision,
    carrier: optional.max(100),
    trackingNumber: optional.max(150),
    status: z.enum(deliveryStatuses),
    expectedOn: date,
  }),
  z.object({
    type: z.literal("setEquipmentDates"),
    id: small,
    revision,
    fiscalExpiresOn: date,
    warrantyExpiresOn: date,
  }),
  z.object({
    type: z.literal("dismissServiceReminder"),
    id: small,
    kind: z.enum(serviceKinds),
    date: date.refine(Boolean),
  }),
  z.object({ type: z.literal("setOrderDates"), id: small, nextBillingOn: date, fiscalExpiresOn: date }),
  z.object({
    type: z.literal("setFiscalReminder"),
    id: small,
    days: z.union([z.literal(0), z.literal(7), z.literal(14), z.literal(30), z.literal(60), z.literal(90)]),
  }),
  z.object({ type: z.literal("dismissFiscalReminder"), id: small }),
  z.object({
    type: z.literal("publishFinalDocument"),
    orderId: small,
    title: small,
    file: z.object({
      url: z.string().regex(/^\/api\/media\/[a-f0-9-]+$/),
      name: small,
      kind: z.enum(["receipt", "contract", "agreement", "service", "other"]),
    }),
  }),
  z.object({ type: z.literal("readTicket"), id: small }),
  z.object({ type: z.literal("readNotifications"), ids: z.array(z.string().max(512)).max(200) }),
  z.object({ type: z.literal("setNotificationCategories"), muted: z.array(z.enum(notificationCategories)).max(6) }),
  z.object({
    type: z.literal("saveProfile"),
    profile: z.object({
      fullName: z.string().max(200),
      birthDate: z.string().max(10),
      phone: z.string().max(50),
      email: z.string().max(254),
      telegram: z.string().max(100),
      max: z.string().max(100),
      company: z.string().max(200),
      notifyEmail: z.boolean(),
      notifyReplies: z.boolean().optional(),
      notifyFiscal: z.boolean().optional(),
      notifyService: z.boolean().optional(),
      notifyWarranty: z.boolean().optional(),
      serviceReminderDays: z
        .union([z.literal(7), z.literal(14), z.literal(30), z.literal(60), z.literal(90)])
        .optional(),
    }),
  }),
  z.object({
    type: z.literal("sendTicketMessage"),
    id: small,
    text: z.string().trim().min(1).max(5000),
    attachment: z.string().regex(/^(|\/api\/media\/[a-f0-9-]+)$/),
  }),
  z.object({
    type: z.literal("rateTicket"),
    id: small,
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().max(2000),
  }),
  z.object({
    type: z.literal("saveDocumentSet"),
    folder: z.object({ id, bankId: small, name: small, active: z.boolean(), version: revision }),
  }),
  z.object({
    type: z.literal("saveBank"),
    bank: z.object({
      id,
      name: small,
      rate: small,
      settlement: small,
      terms: optional.trim().min(1),
      active: z.boolean(),
      version: revision,
    }),
  }),
  z.object({
    type: z.literal("saveTemplate"),
    template: z.object({
      id,
      docxUrl: z
        .string()
        .regex(/^\/api\/media\/[a-f0-9-]+$/)
        .optional(),
      purpose: z.enum(["questionnaire", "bank"]).optional(),
      setId: small,
      bankId: small,
      title: small,
      body: z
        .string()
        .min(1)
        .max(30000)
        .refine((v) => !!v.trim()),
      active: z.boolean(),
      version: revision,
    }),
  }),
  z.object({
    type: z.literal("assignBankTemplates"),
    orderId: id,
    templates: z
      .array(z.object({ templateId: id, version: revision }))
      .min(1)
      .max(100),
  }),
  z.object({ type: z.literal("assignBankTemplate"), orderId: id, templateId: id, version: revision }),
  z.object({ type: z.literal("openBankForm"), ...docRef }),
  z.object({
    type: z.literal("saveBankField"),
    ...docRef,
    value: z.string().trim().max(500),
    direction: z.enum(["next", "back", "stay"]),
  }),
  z.object({ type: z.literal("setBankFormStep"), ...docRef, step: z.number().int().min(0).max(31) }),
  z.object({
    type: z.literal("fillBankForm"),
    ...docRef,
    values: z.array(z.string().trim().max(500)).max(32),
    generate: z.boolean(),
  }),
  z.object({ type: z.literal("signBankForm"), ...docRef, confirmed: z.literal(true), signer: small }),
  z.object({ type: z.literal("submitBankForm"), ...docRef }),
  z.object({ type: z.literal("reviewBankForm"), ...docRef, accept: z.boolean(), comment: optional.trim() }),

  z.object({
    type: z.literal("saveEngineer"),
    engineer: z.object({ id, partner: small, name: small, specialty: small, schedule: small, active: z.boolean() }),
  }),
  z.object({
    type: z.literal("createOrder"),
    requestId: z.string().uuid().optional(),
    catalogRevision: revision.optional(),
    source: z.literal("CRM").optional(),
    initialColumn: small.optional(),
    bankId: small,
    bankVersion: revision,
    customer: small,
    email: z.string().email().max(254),
    phone: z
      .string()
      .trim()
      .min(7)
      .max(32)
      .regex(/^\+?[\d ()-]+$/)
      .refine((v) => {
        const length = v.replace(/\D/g, "").length;
        return length >= 7 && length <= 15;
      }),
    city: z.string().trim().max(200).optional(),
    productId: small,
    planId: small,
    quantity: z.number().int().min(1).max(100),
    extras: z.array(small).max(100),
  }),
  z.object({ type: z.literal("moveOrder"), id, stage: z.enum(stages) }),
  z.object({
    type: z.literal("updatePayment"),
    id,
    payment: z.enum(["Не оплачено", "Оплачено", "Возврат"]),
  }),
  z.object({
    type: z.literal("createTicket"),
    partner: id.optional(),
    customer: small,
    orderId: id,
    subject: small,
    kind: z.enum(ticketKinds),
    message: small.or(z.string().min(1).max(5000)),
  }),
  z.object({
    type: z.literal("updateTicket"),
    engineerId: id.optional(),
    id,
    status: z.enum(ticketStages),
    partner: z.string().max(100),
    message: z.string().max(5000),
  }),
  z.object({ type: z.literal("saveArticle"), article }),
  z.object({ type: z.literal("deleteArticle"), id }),
  z.object({
    type: z.literal("savePlan"),
    id,
    name: small,
    price: z.number().int().min(0).max(10000000),
    description: small,
    features: z.string().min(1).max(5000),
    active: z.boolean().optional(),
    products: productIds.optional(),
    version: revision.optional(),
  }),
  z.object({ type: z.literal("savePartner"), partner }),
  z.object({
    type: z.literal("createDocument"),
    orderId: id,
    title: small,
    notes: optional,
  }),
  z.object({
    type: z.literal("updateDocument"),
    id,
    status: z.enum(["Ожидает заполнения", "На проверке", "На доработке", "Принят"]),
    notes: optional,
    fileName: small.or(z.literal("")),
  }),
]);
