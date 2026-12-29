import { eligibleTemplates } from "../domain/document-sets";
import { catalogRevision, catalogItemActive, publicBanks } from "../../../packages/contracts/catalog";
import type { Snapshot } from "../../../packages/contracts";

// Explicit allowlist: no CRM records, partner contacts, audit or drafts.
export function catalog(s: Snapshot): Snapshot {
  const banks = publicBanks(s);
  return {
    documentSets: s.documentSets.filter((f) => f.active && banks.some((b) => b.id === f.bankId)),
    banks,
    bankTemplates: banks
      .flatMap((b) => eligibleTemplates(s, b.id))
      .map((t) => ({ ...t, body: "", docxUrl: undefined })),
    plans: s.plans.filter((p) => p.active !== false),
    pricing: Object.fromEntries(Object.entries(s.pricing ?? {}).filter(([id]) => catalogItemActive(s, id))),
    catalogModels: s.catalogModels?.filter((p) => catalogItemActive(s, p.id)),
    catalogServices: s.catalogServices?.filter((p) => catalogItemActive(s, p.id)),
    catalogAvailability: s.catalogAvailability,
    catalogRevision: catalogRevision(s),
    articles: s.articles.filter((a) => a.status === "published"),
    partners: s.partners
      .filter((p) => p.status === "Аккредитован")
      .map(({ id, name, city, schedule, services, price, fieldService, status }) => ({
        id,
        name,
        city,
        schedule,
        services,
        price,
        fieldService,
        status,
        email: "",
        address: "",
      })),
    engineers: [],
    orders: [],
    customers: [],
    documents: [],
    tickets: [],
    devices: [],
    audit: [],
  };
}
