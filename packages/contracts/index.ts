import type { Bank, BankForm, BankTemplate, BankCommand, BankDocumentSet } from "./banking";
export const stages = [
  "Новая заявка",
  "В работе",
  "Документы",
  "Ожидает оплату",
  "Комплектация",
  "Доставка",
  "Подключение",
  "Завершён",
  "Отменён",
] as const;
export type Stage = (typeof stages)[number];
export const ticketStages = [
  "Новая",
  "В работе",
  "Диагностика",
  "Ожидает запчасти",
  "Готова",
  "Закрыта",
] as const;
export type TicketStage = (typeof ticketStages)[number];
export const ticketKinds = [
  "Покупка",
  "Подключение",
  "Техническая поддержка",
  "Ремонт",
  "Оплата",
] as const;
export type TicketKind = (typeof ticketKinds)[number];
export type Order = {
  customerId?: string;
  contactName?: string;
  requiresInvoice?: boolean;
  applicationRequestId?: string;
  monthlyPrice?: number;
  nextBillingOn?: string;
  fiscalExpiresOn?: string;
  reminderDays?: number;
  reminderDismissedFor?: string;
  bank?: Bank;
  bankTemplates?: BankTemplate[];
  bankDocumentsIssued?: boolean;
  id: string;
  customer: string;
  email: string;
  city: string;
  product: string;
  plan: string;
  quantity: number;
  services: string;
  amount: number;
  stage: Stage;
  payment: string;
  delivery: string;
  manager: string;
  created: string;
  history: string;
};
export type Engineer = {
  id: string;
  partner: string;
  name: string;
  specialty: string;
  schedule: string;
  active: boolean;
};
export type ChatMessage = { id: string; text: string; created: string; author: string; attachment?: string };
export type CustomerProfile = { fullName: string; birthDate: string; phone: string; email: string; telegram: string; max: string; company: string; notifyEmail: boolean; notifyReplies?: boolean; notifyFiscal?: boolean };
export type Ticket = {
  customerId?: string;
  messages?: ChatMessage[];
  customerReadCount?: number;
  rating?: number;
  ratingComment?: string;
  engineerId?: string;
  id: string;
  customer: string;
  orderId: string;
  subject: string;
  kind: TicketKind;
  status: TicketStage;
  priority: string;
  partner: string;
  owner: string;
  message: string;
  created: string;
  history: string;
};
export type Plan = {
  id: string;
  name: string;
  price: number;
  description: string;
  features: string;
  version: number;
};
export type Article = {
  id: string;
  kind: "news" | "docs";
  title: string;
  category: string;
  summary: string;
  body: string;
  status: "draft" | "published";
  cover: string;
  updated: string;
  position: number;
};
export type Partner = {
  id: string;
  name: string;
  city: string;
  address: string;
  schedule: string;
  services: string;
  price: string;
  fieldService: boolean;
  status: string;
  email: string;
};
export type Device = {
  customerId?: string;
  history?: {at:string; text:string}[];
  id: string;
  customer: string;
  model: string;
  serial: string;
  location: string;
  status: string;
  version: string;
  warranty: string;
};
export type Document = {
  finalFile?: { url: string; name: string; kind: "receipt" | "contract" | "agreement" | "service" | "other" };
  form?: BankForm;
  id: string;
  orderId: string;
  customer: string;
  title: string;
  status: string;
  notes: string;
  fileName: string;
  updated: string;
};
export type Audit = {
  id: string;
  action: string;
  entity: string;
  created: string;
};
export type Customer = {
  id: string;
  name: string;
  email: string;
  city: string;
};
export type Snapshot = {
  pricing?: Record<string, number>;
  ops?: import("./operations").Ops;
  crm?: import("./crm").CRM;
  fiscalReminderIds?: string[];
  profile?: CustomerProfile;
  documentSets: BankDocumentSet[];
  banks: Bank[];
  bankTemplates: BankTemplate[];
  engineers: Engineer[];
  orders: Order[];
  tickets: Ticket[];
  plans: Plan[];
  articles: Article[];
  partners: Partner[];
  devices: Device[];
  documents: Document[];
  audit: Audit[];
  customers: Customer[];
};
export const products = [
  {
    id: "pos3",
    name: "ПЭЙМОБ-Ф",
    title: "Онлайн-касса 3 в 1",
    photo: "/pos3.webp",
    description: "Мобильная онлайн-касса на Android со встроенным терминалом для банковских карт.",
  },
  {
    id: "softpos",
    name: "PayMob для Android",
    title: "Облачная касса",
    photo: "/softpos.webp",
    description: "Приложение для приёма платежей на Android-смартфоне с фискализацией в облаке.",
  },
] as const;
export const extras = [
  { id: "fn", name: "ФН на 15 месяцев" },
  { id: "fn36", name: "ФН на 36 месяцев" },
  { id: "setup", name: "Подключение и настройка" },
  { id: "registration", name: "Регистрация ККТ в ФНС" },
  { id: "ofd", name: "Подключение ОФД" },
  { id: "training", name: "Обучение кассиров" },
  { id: "delivery", name: "Доставка" },
] as const;
export const money = (n: number) =>
  new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(n);
export const shortDate = (s: string) =>
  new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(s));
export type Command =
 | import("./operations").Operation
  | import("./crm").CrmCommand
  | { type: "savePrice"; id: string; price: number }
  | { type: "setOrderDates"; id: string; nextBillingOn: string; fiscalExpiresOn: string }
  | { type: "setFiscalReminder"; id: string; days: number }
  | { type: "dismissFiscalReminder"; id: string }
  | { type: "publishFinalDocument"; orderId: string; title: string; file: NonNullable<Document["finalFile"]> }
  | { type: "readTicket"; id: string }
  | { type: "saveProfile"; profile: CustomerProfile }
  | { type: "sendTicketMessage"; id: string; text: string; attachment: string }
  | { type: "rateTicket"; id: string; rating: number; comment: string }
  | BankCommand
  | { type: "saveEngineer"; engineer: Engineer }
  | {
    type: "createOrder";
    requestId?: string;
    source?: "CRM"; initialColumn?:string;
    bankId: string; bankVersion: number;
    customer: string;
    email: string;
    phone?: string;
    city?: string;
    productId: string;
    planId: string;
    quantity: number;
    extras: string[];
  }
  | { type: "moveOrder"; id: string; stage: Stage }
  | { type: "updatePayment"; id: string; payment: string }
  | {
    type: "createTicket";
    partner?: string;
    customer: string;
    orderId: string;
    subject: string;
    kind: TicketKind;
    message: string;
  }
  | {
    type: "updateTicket";
    engineerId?: string;
    id: string;
    status: TicketStage;
    partner: string;
    message: string;
  }
  | { type: "saveArticle"; article: Article }
  | { type: "deleteArticle"; id: string }
  | {
    type: "savePlan";
    id: string;
    name: string;
    price: number;
    description: string;
    features: string;
  }
  | { type: "savePartner"; partner: Partner }
  | { type: "createDocument"; orderId: string; title: string; notes: string }
  | {
    type: "updateDocument";
    id: string;
    status: string;
    notes: string;
    fileName: string;
  };
