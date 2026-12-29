import { bankSetup, type BankSetup } from "../../packages/contracts/banking";
import type { Snapshot } from "../../packages/contracts";

export function setupLinkText(step: BankSetup): string {
  switch (step.kind) {
    case "new-set":
      return "Создать комплект документов";
    case "enable-set":
      return "Включить комплект «" + step.folder.name + "»";
    case "new-template":
      return "Добавить шаблон анкеты или банковского документа";
    case "enable-template":
      return "Включить документ «" + step.template.title + "»";
  }
}

export function BankSetupNotice({ data, bankId }: { data: Snapshot; bankId: string }) {
  const step = bankSetup(data, bankId);
  if (!step) return null;
  return (
    <div className="banner-note" role="status">
      Публикация банка недоступна: нужен хотя бы один активный шаблон в активном комплекте.{" "}
      <a className="text-button" href={"#documents/" + bankId + "/setup"}>
        {setupLinkText(step)}
      </a>
      . После настройки вернитесь к условиям банка и включите его.
    </div>
  );
}
