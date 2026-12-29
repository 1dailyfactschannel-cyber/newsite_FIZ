import { type Command, type Snapshot } from "../../../packages/contracts";
import { finalDocumentIssue } from "../../../packages/contracts/crm-view";
import { now } from "../domain/rules";
import { find, ref, type CommandResult } from "./command-helpers";
type LocalCommand = Extract<Command, { type: "publishFinalDocument" | "createDocument" | "updateDocument" }>;
export function applyDocumentCommands(s: Snapshot, c: LocalCommand): CommandResult {
  let entity: string, action: string;
  switch (c.type) {
    case "publishFinalDocument": {
      const o = find(s.orders, c.orderId);
      const issue = finalDocumentIssue(s, o, c.file.kind);
      if (issue) throw new Error(issue);
      entity = ref("DOC");
      s.documents.unshift({
        id: entity,
        orderId: o.id,
        customer: o.customer,
        title: c.title,
        status: "Принят",
        notes: "",
        fileName: c.file.name,
        finalFile: c.file,
        updated: now(),
      });
      action = "Выдан итоговый документ";
      break;
    }
    case "createDocument": {
      const order = find(s.orders, c.orderId);
      if (order.requiresInvoice && order.payment !== "Оплачено") throw new Error("Документы доступны после оплаты");
      entity = ref("DOC");
      action = "Документ направлен клиенту";
      s.documents.unshift({
        id: entity,
        orderId: order.id,
        customer: order.customer,
        title: c.title,
        notes: c.notes,
        status: "Ожидает заполнения",
        fileName: "",
        updated: now(),
      });
      break;
    }
    case "updateDocument": {
      const doc = find(s.documents, c.id);
      if (doc.finalFile) throw new Error("Выданный итоговый документ нельзя изменять");
      if (doc.form) throw new Error("Для банковских документов используйте заполнение, подписание и проверку");
      entity = doc.id;
      action = "Документ: " + c.status;
      Object.assign(doc, {
        status: c.status,
        notes: c.notes,
        fileName: c.fileName,
        updated: now(),
      });
      break;
    }
  }
  return { entity, action };
}
