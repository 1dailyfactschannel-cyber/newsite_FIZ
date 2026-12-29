export type Bank = {
  id: string;
  name: string;
  rate: string;
  settlement: string;
  terms: string;
  active: boolean;
  version: number;
};
export type BankDocumentSet = { id: string; bankId: string; name: string; active: boolean; version: number };
export type BankTemplate = {
  docxUrl?: string;
  purpose?: "questionnaire" | "bank";
  setId?: string;
  id: string;
  bankId: string;
  title: string;
  body: string;
  active: boolean;
  version: number;
};
export type BankForm = {
  bank: Bank;
  template: BankTemplate;
  fields: { label: string; value: string }[];
  revision: number;
  currentStep?: number;
  startedAt?: string;
  lastActivityAt?: string;
  signatureId?: string;
  events?: { action: string; at: string }[];
  resolvedValues?: Record<string, string>;
  generated?: string;
  signedAt?: string;
  submittedAt?: string;
  signer?: string;
  previous: {
    resolvedValues?: Record<string, string>;
    signatureId?: string;
    submittedAt?: string;
    text: string;
    signedAt?: string;
    signer: string;
    comment: string;
  }[];
};
export type BankCommand =
  | { type: "saveDocumentSet"; folder: BankDocumentSet }
  | { type: "saveBank"; bank: Bank }
  | { type: "saveTemplate"; template: BankTemplate }
  | { type: "assignBankTemplates"; orderId: string; templates: { templateId: string; version: number }[] }
  | { type: "assignBankTemplate"; orderId: string; templateId: string; version: number }
  | { type: "openBankForm"; id: string; revision: number }
  | { type: "saveBankField"; id: string; revision: number; value: string; direction: "next" | "back" | "stay" }
  | { type: "setBankFormStep"; id: string; revision: number; step: number }
  | { type: "fillBankForm"; id: string; revision: number; values: string[]; generate: boolean }
  | { type: "signBankForm"; id: string; revision: number; confirmed: true; signer: string }
  | { type: "submitBankForm"; id: string; revision: number }
  | { type: "reviewBankForm"; id: string; revision: number; accept: boolean; comment: string };
export const automaticFields = ["Организация", "Город", "Email", "Заказ", "Банк"];
export const templateTokens = (body: string) => [
  ...new Set(Array.from(body.matchAll(/\{\{([^{}\r\n]{1,80})\}\}/gu), (m) => m[1].trim())),
];
export const manualFields = (body: string, contactOnly = false) =>
  templateTokens(body).filter(
    (x) => !automaticFields.includes(x) || (contactOnly && (x === "Организация" || x === "Город")),
  );

export function currentFormStep(form: BankForm): number {
  const missing = form.fields.findIndex((f) => !f.value.trim());
  return Math.min(form.fields.length, Math.max(0, form.currentStep ?? (missing < 0 ? form.fields.length : missing)));
}
export function bankFormActivity(form: BankForm): string {
  if (form.submittedAt) return "Отправлен на проверку";
  if (form.signedAt) return "Подтверждён";
  if (form.generated) return "Читает сформированный документ";
  if (!form.startedAt && !form.fields.some((f) => f.value)) return "Ещё не начал";
  const step = currentFormStep(form);
  return step === form.fields.length
    ? "Готов к формированию"
    : "Заполняет поле " + (step + 1) + " из " + form.fields.length + ": " + form.fields[step].label;
}

// An internal acknowledgement, not an electronic signature. The DOCX export
// uses the identical text in the customer and operator interfaces.
export function formedDocumentText(form: BankForm): string {
  const text = form.generated ?? "";
  if (!form.signedAt) return text;
  return (
    text +
    "\n\nПОДТВЕРЖДЕНИЕ ОЗНАКОМЛЕНИЯ: " +
    (form.signatureId || form.signer || "") +
    "\nПодтверждено: " +
    new Date(form.signedAt).toLocaleString("ru-RU", { timeZone: "Europe/Moscow" }) +
    "\nНе является электронной подписью."
  );
}

type BankDocuments = { documentSets: BankDocumentSet[]; bankTemplates: BankTemplate[] };

// Shared eligibility rule for publication, catalog projection and setup guidance.
export function activeBankTemplates(s: BankDocuments, bankId: string): BankTemplate[] {
  return s.bankTemplates.filter(
    (t) =>
      t.active &&
      t.bankId === bankId &&
      s.documentSets.some((folder) => folder.id === t.setId && folder.bankId === bankId && folder.active),
  );
}

export type BankSetup =
  | { kind: "new-set" }
  | { kind: "enable-set"; folder: BankDocumentSet }
  | { kind: "new-template"; folder: BankDocumentSet }
  | { kind: "enable-template"; template: BankTemplate };

export function bankSetup(s: BankDocuments, bankId: string): BankSetup | null {
  if (activeBankTemplates(s, bankId).length) return null;
  const folders = s.documentSets.filter((f) => f.bankId === bankId);
  const templates = s.bankTemplates.filter((t) => t.bankId === bankId);
  if (!folders.length) return { kind: "new-set" };
  const existing = templates.find((t) => t.active && folders.some((f) => f.id === t.setId));
  if (existing) return { kind: "enable-set", folder: folders.find((f) => f.id === existing.setId)! };
  const folder = folders.find((f) => f.active);
  if (!folder) return { kind: "enable-set", folder: folders[0] };
  const template = templates.find((t) => t.setId === folder.id);
  return template ? { kind: "enable-template", template } : { kind: "new-template", folder };
}
