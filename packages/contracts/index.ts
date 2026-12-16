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
export type Ticket = {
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
    name: "POS-касса 3 в 1",
    price: 34900,
    description: "Касса, терминал и кассовое ПО в едином устройстве.",
  },
  {
    id: "softpos",
    name: "SoftPOS",
    price: 0,
    description: "Приём бесконтактных платежей на совместимом смартфоне.",
  },
  {
    id: "software",
    name: "Кассовое ПО",
    price: 4900,
    description: "Программное обеспечение для вашей торговой точки.",
  },
] as const;
export const extras = [
  { id: "fn", name: "Фискальный накопитель", price: 13900 },
  { id: "registration", name: "Регистрация ККТ", price: 2500 },
  { id: "ofd", name: "Подключение ОФД", price: 3000 },
  { id: "delivery", name: "Доставка", price: 900 },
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
  | BankCommand
  | { type: "saveEngineer"; engineer: Engineer }
  | {
    type: "createOrder";
    bankId: string; bankVersion: number;
    customer: string;
    email: string;
    city: string;
    productId: string;
    planId: string;
    quantity: number;
    extras: string[];
  }
  | { type: "moveOrder"; id: string; stage: Stage }
  | { type: "updatePayment"; id: string; payment: string }
  | {
    type: "createTicket";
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
