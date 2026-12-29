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
export const ticketStages = ["Новая", "В работе", "Диагностика", "Ожидает запчасти", "Готова", "Закрыта"] as const;
export type TicketStage = (typeof ticketStages)[number];
export const ticketKinds = ["Покупка", "Подключение", "Техническая поддержка", "Ремонт", "Оплата"] as const;
export type TicketKind = (typeof ticketKinds)[number];
export type Order = {
  /** Physical kit per equipment unit, captured at order creation. */
  stockKit?: string[];
  productId?: string;
  productKind?: "physical" | "software";
  customerId?: string;
  contactName?: string;
  requiresInvoice?: boolean;
  paymentMethod?: "invoice" | "demo_online";
  applicationRequestId?: string;
  monthlyPrice?: number;
  nextBillingOn?: string;
  subscriptionState?: import("./lifecycle").SubscriptionState;
  billingAnchorDay?: number;
  licenseState?: import("./lifecycle").LicenseState;
  licenseRef?: string;
  licenseExpiresOn?: string;
  ofdExpiresOn?: string;
  serviceRevision?: number;
  serviceReminderRead?: Partial<Record<import("./lifecycle").ServiceKind, string>>;
  fiscalExpiresOn?: string;
  warrantyExpiresOn?: string;
  warrantyRemindersRead?: string[];
  reminderDays?: number;
  reminderDismissedFor?: string;
  bank?: Bank;
  /** Legacy persisted snapshot; no longer used for dispatch. */
  bankTemplates?: BankTemplate[];
  /** Legacy automatic-issuance marker; ignored by manual dispatch. */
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
  shipmentTracking?: import("./logistics").ShipmentTracking[];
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
export type CustomerProfile = {
  fullName: string;
  birthDate: string;
  phone: string;
  email: string;
  telegram: string;
  max: string;
  company: string;
  notifyEmail: boolean;
  notifyReplies?: boolean;
  notifyFiscal?: boolean;
  notifyService?: boolean;
  notifyWarranty?: boolean;
  serviceReminderDays?: number;
  notificationPreferences?: import("./notifications").NotificationPreferences;
};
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
  active?: boolean;
  products?: string[];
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
  /** Immutable source shipment for a warehouse-created passport. */
  orderId?: string;
  shipmentId?: string;
  returnedAt?: string;
  returnMovementId?: string;
  customerId?: string;
  history?: { at: string; text: string }[];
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
  actorId?: string;
  actorRole?: import("./identity").AccountRole | "system";
  id: string;
  action: string;
  entity: string;
  created: string;
};
export type Customer = {
  id: string;
  accountId?: string;
  name: string;
  email: string;
  city: string;
};
export type Snapshot = {
  operator?: import("./operator-access").OperatorProfile;
  pricing?: Record<string, number>;
  catalogAvailability?: Record<string, boolean>;
  catalogRevision?: number;
  catalogModels?: import("./catalog-items").CatalogProduct[];
  catalogServices?: import("./catalog-items").CatalogExtra[];
  ops?: import("./operations").Ops;
  crm?: import("./crm").CRM;
  fiscalReminderIds?: string[];
  serviceToday?: string;
  notificationEvents?: import("./notifications").NotificationEvent[];
  notificationCenter?: import("./notifications").Notice[];
  notificationMuted?: import("./notifications").NotificationCategory[];
  serviceAlerts?: import("./lifecycle").ServiceAlert[];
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
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(n);
export const shortDate = (s: string) =>
  new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(s));
export type Command =
  | import("./operator-line").OperatorCommand
  | import("./operations").Operation
  | import("./crm").CrmCommand
  | { type: "savePrice"; id: string; price: number }
  | {
      type: "saveCatalogModel";
      revision: number;
      model: import("./catalog-items").CatalogProduct;
      price: number | null;
      active: boolean;
    }
  | {
      type: "saveCatalogService";
      revision: number;
      service: import("./catalog-items").CatalogExtra;
      price: number | null;
      active: boolean;
    }
  | { type: "saveCatalogItem"; id: string; price: number | null; active: boolean; revision: number }
  | {
      type: "configureService";
      id: string;
      revision: number;
      subscriptionState: import("./lifecycle").SubscriptionState;
      nextBillingOn: string;
      licenseState: import("./lifecycle").LicenseState;
      licenseExpiresOn: string;
      fiscalExpiresOn: string;
      ofdExpiresOn: string;
    }
  | {
      type: "saveShipmentTracking";
      orderId: string;
      movementId: string;
      revision: number;
      carrier: string;
      trackingNumber: string;
      status: import("./logistics").DeliveryStatus;
      expectedOn: string;
    }
  | { type: "setEquipmentDates"; id: string; revision: number; fiscalExpiresOn: string; warrantyExpiresOn: string }
  | { type: "dismissServiceReminder"; id: string; kind: import("./lifecycle").ServiceKind; date: string }
  | { type: "setOrderDates"; id: string; nextBillingOn: string; fiscalExpiresOn: string }
  | { type: "setFiscalReminder"; id: string; days: number }
  | { type: "dismissFiscalReminder"; id: string }
  | { type: "publishFinalDocument"; orderId: string; title: string; file: NonNullable<Document["finalFile"]> }
  | { type: "readTicket"; id: string }
  | { type: "readNotifications"; ids: string[] }
  | { type: "setNotificationCategories"; muted: import("./notifications").NotificationCategory[] }
  | { type: "saveProfile"; profile: CustomerProfile }
  | { type: "sendTicketMessage"; id: string; text: string; attachment: string }
  | { type: "rateTicket"; id: string; rating: number; comment: string }
  | BankCommand
  | { type: "saveEngineer"; engineer: Engineer }
  | {
      type: "createOrder";
      requestId?: string;
      catalogRevision?: number;
      source?: "CRM";
      initialColumn?: string;
      bankId: string;
      bankVersion: number;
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
      active?: boolean;
      products?: string[];
      version?: number;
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
