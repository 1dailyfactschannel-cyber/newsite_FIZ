export type Bank = { id: string; name: string; rate: string; settlement: string; terms: string; active: boolean; version: number };
export type BankDocumentSet = { id: string; bankId: string; name: string; active: boolean; version: number };
export type BankTemplate = { setId?: string; id: string; bankId: string; title: string; body: string; active: boolean; version: number };
export type BankForm = {
  bank: Bank; template: BankTemplate; fields: { label: string; value: string }[]; revision: number;
  currentStep?: number; startedAt?: string; lastActivityAt?: string; signatureId?: string;
  events?: { action: string; at: string }[];
  generated?: string; signedAt?: string; submittedAt?: string; signer?: string;
  previous: { signatureId?: string; submittedAt?: string; text: string; signedAt: string; signer: string; comment: string }[];
};
export type BankCommand =
  | { type: "saveDocumentSet"; folder: BankDocumentSet }
  | { type: "saveBank"; bank: Bank }
  | { type: "saveTemplate"; template: BankTemplate }
  | { type: "openBankForm"; id: string; revision: number }
  | { type: "saveBankField"; id: string; revision: number; value: string; direction: "next" | "back" | "stay" }
  | { type: "setBankFormStep"; id: string; revision: number; step: number }
  | { type: "fillBankForm"; id: string; revision: number; values: string[]; generate: boolean }
  | { type: "signBankForm"; id: string; revision: number; confirmed: true; signer: string }
  | { type: "submitBankForm"; id: string; revision: number }
  | { type: "reviewBankForm"; id: string; revision: number; accept: boolean; comment: string };
export const automaticFields = ["Организация", "Город", "Email", "Заказ", "Банк"];
export const templateTokens = (body: string) => [...new Set(Array.from(body.matchAll(/\{\{([^{}\r\n]{1,80})\}\}/gu), m => m[1].trim()))];
export const manualFields = (body: string) => templateTokens(body).filter(x => !automaticFields.includes(x));

export function currentFormStep(form: BankForm): number {
  const missing = form.fields.findIndex(f => !f.value.trim());
  return Math.min(form.fields.length, Math.max(0, form.currentStep ?? (missing < 0 ? form.fields.length : missing)));
}
export function bankFormActivity(form: BankForm): string {
  if (form.submittedAt) return "Отправлен на проверку";
  if (form.signedAt) return "Подписан (демо)";
  if (form.generated) return "Читает сформированный документ";
  if (!form.startedAt && !form.fields.some(f => f.value)) return "Ещё не начал";
  const step = currentFormStep(form);
  return step === form.fields.length ? "Готов к формированию" : "Заполняет поле " + (step + 1) + " из " + form.fields.length + ": " + form.fields[step].label;
}
