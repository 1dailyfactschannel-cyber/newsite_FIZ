import type { Snapshot } from "../../../packages/contracts";

export function newWorkspace(): Snapshot {
  return {
    documentSets: [],
    banks: [],
    bankTemplates: [],
    engineers: [],
    orders: [],
    tickets: [],
    plans: [],
    articles: [],
    partners: [],
    devices: [],
    documents: [],
    audit: [],
    customers: [],
    pricing: {},
  };
}
