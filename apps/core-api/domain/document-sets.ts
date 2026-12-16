import type { Snapshot } from "../../../packages/contracts";
import type { BankDocumentSet, BankTemplate } from "../../../packages/contracts/banking";

// Deterministic compatibility for templates created before folders existed.
export function normalizeDocumentSets(s: Snapshot): Snapshot {
  s.documentSets ??= [];
  for (const template of s.bankTemplates) {
    if (!template.setId) {
      const id = template.bankId + "-onboarding";
      if (!s.documentSets.some(folder => folder.id === id)) {
        s.documentSets.push({ id, bankId: template.bankId, name: "Подключение эквайринга", active: true, version: 1 });
      }
      template.setId = id;
    }
  }
  return s;
}
export function eligibleTemplates(s: Snapshot, bankId: string): BankTemplate[] {
  return s.bankTemplates.filter(t => t.active && t.bankId === bankId &&
    s.documentSets.some(folder => folder.id === t.setId && folder.bankId === bankId && folder.active));
}
export function saveDocumentSet(s: Snapshot, input: BankDocumentSet) {
  const bank = s.banks.find(b => b.id === input.bankId);
  if (!bank) throw new Error("Банк не найден");
  const existing = s.documentSets.find(folder => folder.id === input.id);
  if (input.id && (!existing || existing.bankId !== input.bankId)) throw new Error("Комплект не найден");
  if ((existing?.version || 0) !== input.version) throw new Error("Комплект изменился. Обновите данные.");
  if (s.documentSets.some(folder => folder.bankId === input.bankId && folder.id !== input.id && folder.name.toLocaleLowerCase() === input.name.trim().toLocaleLowerCase()))
    throw new Error("Комплект с таким названием уже существует");
  const folder = { ...input, id: existing?.id || crypto.randomUUID(), name: input.name.trim(), version: input.version + 1 };
  if (existing) Object.assign(existing, folder); else s.documentSets.push(folder);
  bank.version++;
  if (!eligibleTemplates(s, bank.id).length) bank.active = false;
  return { entity: folder.id, action: "Сохранён комплект документов" };
}
