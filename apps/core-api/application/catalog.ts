import { eligibleTemplates } from "../domain/document-sets";
import type { Snapshot } from "../../../packages/contracts";

// Explicit allowlist: no CRM records, partner contacts, audit or drafts.
export function catalog(s: Snapshot): Snapshot {
  const banks = s.banks.filter(b => b.active && eligibleTemplates(s, b.id).length);
  return {
    documentSets: s.documentSets.filter(f => f.active && banks.some(b => b.id === f.bankId)),
    banks, bankTemplates: banks.flatMap(b => eligibleTemplates(s, b.id)).map(t => ({ ...t, body: "" })),
    plans: s.plans, pricing: s.pricing,
    articles: s.articles.filter((a) => a.status === "published"),
    partners: s.partners.filter((p) => p.status === "Аккредитован")
      .map(({ id, name, city, schedule, services, price, fieldService, status }) =>
        ({ id, name, city, schedule, services, price, fieldService, status, email: "", address: "" })),
    engineers: [], orders: [], customers: [], documents: [], tickets: [], devices: [], audit: [],
  };
}
