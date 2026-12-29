/** Temporary, tab-local contact draft; never placed in the URL or sent before login. */
export type ApplicationDraft = {
  resume: string;
  catalogRevision?: number;
  bankVersion: number;
  requestId: string;
  customer: string;
  email: string;
  phone: string;
  created: number;
};
const key = "pos-application-draft";
const ttl = 15 * 60 * 1000;
export function clearApplicationDraft() {
  try {
    sessionStorage.removeItem(key);
  } catch {
    /* Storage may be disabled. */
  }
}
export function saveApplicationDraft(draft: ApplicationDraft) {
  try {
    sessionStorage.setItem(key, JSON.stringify(draft));
  } catch {
    /* Contact fields can be entered again. */
  }
}
export function readApplicationDraft(): ApplicationDraft | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<ApplicationDraft>;
    if (
      typeof value.created !== "number" ||
      Date.now() - value.created > ttl ||
      typeof value.resume !== "string" ||
      typeof value.bankVersion !== "number" ||
      (value.catalogRevision !== undefined && !Number.isSafeInteger(value.catalogRevision)) ||
      typeof value.requestId !== "string" ||
      typeof value.customer !== "string" ||
      typeof value.email !== "string" ||
      typeof value.phone !== "string"
    ) {
      clearApplicationDraft();
      return null;
    }
    return value as ApplicationDraft;
  } catch {
    clearApplicationDraft();
    return null;
  }
}
