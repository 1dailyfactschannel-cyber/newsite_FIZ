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
  cover: z.string().max(300),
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
  status: z.enum([
    "На проверке",
    "Документы",
    "Ожидает оплату",
    "Аккредитован",
    "Приостановлен",
  ]),
  email: z.string().email(),
});
const revision = z.number().int().nonnegative();
const docRef = { id: small, revision };
export const commandSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("saveDocumentSet"), folder: z.object({ id, bankId: small, name: small, active: z.boolean(), version: revision }) }),
  z.object({ type: z.literal("saveBank"), bank: z.object({ id, name: small, rate: small, settlement: small, terms: optional.trim().min(1), active: z.boolean(), version: revision }) }),
  z.object({ type: z.literal("saveTemplate"), template: z.object({ id, setId: small, bankId: small, title: small, body: z.string().trim().min(1).max(30000), active: z.boolean(), version: revision }) }),
  z.object({ type: z.literal("openBankForm"), ...docRef }),
  z.object({ type: z.literal("saveBankField"), ...docRef, value: z.string().trim().max(500), direction: z.enum(["next", "back", "stay"]) }),
  z.object({ type: z.literal("setBankFormStep"), ...docRef, step: z.number().int().min(0).max(29) }),
  z.object({ type: z.literal("fillBankForm"), ...docRef, values: z.array(z.string().trim().max(500)).max(30), generate: z.boolean() }),
  z.object({ type: z.literal("signBankForm"), ...docRef, confirmed: z.literal(true), signer: small }),
  z.object({ type: z.literal("submitBankForm"), ...docRef }),
  z.object({ type: z.literal("reviewBankForm"), ...docRef, accept: z.boolean(), comment: optional.trim() }),

  z.object({
    type: z.literal("saveEngineer"),
    engineer: z.object({ id, partner: small, name: small, specialty: small, schedule: small, active: z.boolean() }),
  }),
  z.object({
    type: z.literal("createOrder"),
    bankId: small, bankVersion: revision,
    customer: small,
    email: z.string().email().max(254),
    city: small,
    productId: small,
    planId: small,
    quantity: z.number().int().min(1).max(100),
    extras: z.array(z.string()).max(4),
  }),
  z.object({ type: z.literal("moveOrder"), id, stage: z.enum(stages) }),
  z.object({
    type: z.literal("updatePayment"),
    id,
    payment: z.enum(["Не оплачено", "Оплачено", "Возврат"]),
  }),
  z.object({
    type: z.literal("createTicket"),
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
    status: z.enum([
      "Ожидает заполнения",
      "На проверке",
      "На доработке",
      "Принят",
    ]),
    notes: optional,
    fileName: small.or(z.literal("")),
  }),
]);
