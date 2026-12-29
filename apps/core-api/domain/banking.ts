import { eligibleTemplates, saveDocumentSet } from "./document-sets";
import type { Snapshot, Order, Document } from "../../../packages/contracts";
import type { BankCommand } from "../../../packages/contracts/banking";
import { manualFields, templateTokens, currentFormStep } from "../../../packages/contracts/banking";
import { now } from "./rules";
const requireValue = <T>(x: T | undefined): T => {
  if (!x) throw new Error("Запись не найдена");
  return x;
};
export function selectedBank(s: Snapshot, id: string, version: number) {
  const bank = requireValue(s.banks.find((b) => b.id === id && b.active));
  if (bank.version !== version) throw new Error("Условия банка изменились. Обновите страницу и выберите банк заново.");
  if (!eligibleTemplates(s, id).length) throw new Error("Нет активных шаблонов банка");
  return structuredClone(bank);
}
function newForm(order: Order, t: import("../../../packages/contracts/banking").BankTemplate): Document {
  return {
    id: "DOC-" + crypto.randomUUID(),
    orderId: order.id,
    customer: order.customer,
    title: t.title,
    status: "Ожидает заполнения",
    notes: "",
    fileName: "",
    updated: now(),
    form: {
      bank: structuredClone(order.bank!),
      template: structuredClone(t),
      fields: manualFields(t.body, !!order.contactName).map((label) => ({ label, value: "" })),
      revision: 0,
      previous: [],
    },
  };
}
export function applyBankCommand(s: Snapshot, c: BankCommand) {
  let entity: string;
  let action: string = c.type;
  if (c.type === "saveDocumentSet") return saveDocumentSet(s, c.folder);
  if (c.type === "assignBankTemplate" || c.type === "assignBankTemplates") {
    const order = requireValue(s.orders.find((o) => o.id === c.orderId));
    if (order.stage === "Отменён") throw new Error("Заявка отменена");
    const refs = c.type === "assignBankTemplate" ? [c] : c.templates;
    if (!refs.length || refs.length > 100 || new Set(refs.map((r) => r.templateId)).size !== refs.length)
      throw new Error("Выберите уникальные шаблоны (до 100)");
    const available = eligibleTemplates(s, order.bank?.id || "");
    // Validate the entire selection before creating any records.
    const templates = refs.map((ref) => {
      const template = requireValue(available.find((t) => t.id === ref.templateId));
      if (template.version !== ref.version) throw new Error("Шаблон изменился. Обновите данные.");
      if (s.documents.some((d) => d.orderId === order.id && d.form?.template.id === template.id))
        throw new Error("Этот документ уже назначен");
      return template;
    });
    const docs = templates.map((t) => newForm(order, t));
    const at = now();
    for (const doc of docs) {
      doc.form!.events = [{ action: "Оператор отправил документ клиенту", at }];
    }
    s.documents.unshift(...docs);
    return {
      entity: c.type === "assignBankTemplate" ? docs[0].id : order.id,
      action: "Оператор отправил клиенту: " + templates.map((t) => t.title).join(", "),
    };
  }
  if (c.type === "saveBank") {
    const old = s.banks.find((b) => b.id === c.bank.id);
    if (c.bank.id && !old) throw new Error("Банк не найден");
    if ((old?.version || 0) !== c.bank.version) throw new Error("Условия изменились. Обновите данные.");
    if (c.bank.active && !eligibleTemplates(s, old?.id || "").length)
      throw new Error("Сначала загрузите активный шаблон, затем включите банк");
    const bank = { ...c.bank, id: old?.id || crypto.randomUUID(), version: c.bank.version + 1 };
    if (old) Object.assign(old, bank);
    else s.banks.push(bank);
    entity = bank.id;
  } else if (c.type === "saveTemplate") {
    const bank = requireValue(s.banks.find((b) => b.id === c.template.bankId));
    const folder = s.documentSets.find((f) => f.id === c.template.setId && f.bankId === bank.id);
    if (!folder) throw new Error("Выберите комплект этого банка");
    const old = s.bankTemplates.find((t) => t.id === c.template.id);
    if (c.template.id && (!old || old.bankId !== bank.id)) throw new Error("Шаблон не найден");
    if ((old?.version || 0) !== c.template.version) throw new Error("Шаблон изменился. Обновите данные.");
    const body = c.template.body;
    if (
      !manualFields(body).length ||
      manualFields(body).length > 30 ||
      /[{}]/u.test(body.replace(/\{\{([^{}\r\n]{1,80})\}\}/gu, "")) ||
      templateTokens(body).some((t) => !t)
    )
      throw new Error("Используйте от 1 до 30 заполняемых полей вида {{Адрес точки}}, без одиночных фигурных скобок");
    const template = { ...c.template, id: old?.id || crypto.randomUUID(), version: c.template.version + 1 };
    if (old) {
      Object.assign(old, template);
      if (!template.docxUrl) delete old.docxUrl;
    } else s.bankTemplates.push(template);
    bank.version++;
    if (!eligibleTemplates(s, bank.id).length) bank.active = false;
    entity = template.id;
  } else {
    const doc = requireValue(s.documents.find((d) => d.id === c.id)),
      f = requireValue(doc.form);
    const order = requireValue(s.orders.find((o) => o.id === doc.orderId));
    if (order.stage === "Отменён") throw new Error("Заявка отменена");
    const requiresSignature = f.template.purpose !== "questionnaire";
    if (f.revision !== c.revision) throw new Error("Документ изменился. Обновите данные.");
    if (
      ["openBankForm", "saveBankField", "setBankFormStep", "fillBankForm"].includes(c.type) &&
      (f.signedAt || doc.status === "Принят" || doc.status === "На проверке")
    )
      throw new Error("Подписанный или отправленный документ нельзя изменять");
    if (c.type === "openBankForm") {
      if (f.generated) throw new Error("Документ уже сформирован");
      f.startedAt ??= now();
      f.currentStep = currentFormStep(f);
      doc.status = f.currentStep === f.fields.length ? "Готов к формированию" : "Заполняется";
      action = "Клиент открыл документ для заполнения";
    } else if (c.type === "saveBankField") {
      if (f.generated) throw new Error("Сначала вернитесь к редактированию полей");
      const step = currentFormStep(f);
      if (step >= f.fields.length) throw new Error("Все поля уже заполнены");
      if (c.direction === "next" && !c.value.trim()) throw new Error("Заполните поле перед переходом далее");
      f.startedAt ??= now();
      f.fields[step].value = c.value.trim();
      f.currentStep = c.direction === "next" ? step + 1 : c.direction === "back" ? Math.max(0, step - 1) : step;
      doc.status = f.currentStep === f.fields.length ? "Готов к формированию" : "Заполняется";
      action =
        c.direction === "next"
          ? "Сохранено поле " + (step + 1) + " из " + f.fields.length
          : "Черновик поля " + (step + 1) + " сохранён";
    } else if (c.type === "setBankFormStep") {
      const step = currentFormStep(f);
      if (c.step > step || c.step >= f.fields.length) throw new Error("Поля заполняются последовательно");
      delete f.generated;
      delete f.resolvedValues;
      f.currentStep = c.step;
      f.startedAt ??= now();
      doc.status = "Заполняется";
      action = "Возврат к полю " + (c.step + 1) + " из " + f.fields.length;
    } else if (c.type === "fillBankForm") {
      if (f.signedAt || doc.status === "Принят" || doc.status === "На проверке")
        throw new Error("Подписанный или отправленный документ нельзя изменять");
      if (c.values.length !== f.fields.length) throw new Error("Поля документа изменились");
      if (c.generate && c.values.some((v) => !v.trim())) throw new Error("Заполните все поля перед формированием");
      f.fields.forEach((v, i) => {
        v.value = c.values[i].trim();
      });
      delete f.generated;
      delete f.resolvedValues;
      if (c.generate) {
        const order = requireValue(s.orders.find((o) => o.id === doc.orderId));
        const auto: Record<string, string> = {
          Организация: order.contactName ? "" : order.customer,
          Город: order.city,
          Email: order.email,
          Заказ: order.id,
          Банк: f.bank.name,
        };
        const values = { ...auto, ...Object.fromEntries(f.fields.map((x) => [x.label, x.value])) };
        f.resolvedValues = values;
        f.generated = [
          doc.title,
          doc.id,
          "Заказ: " + order.id,
          "Шаблон v" + f.template.version,
          "Условия v" + f.bank.version + ": " + f.bank.rate + "; " + f.bank.settlement + "; " + f.bank.terms,
          "",
          f.template.body.replace(/\{\{([^{}\r\n]{1,80})\}\}/gu, (_, key: string) => values[key.trim()] || ""),
        ].join("\n");
      }
      f.startedAt ??= now();
      f.currentStep = f.fields.findIndex((field) => !field.value.trim());
      if (f.currentStep < 0) f.currentStep = f.fields.length;
      doc.status = c.generate ? "Сформирован" : "Черновик";
      action = c.generate
        ? requiresSignature
          ? "Документ сформирован, ожидает подписи"
          : "Анкета сформирована"
        : "Черновик сохранён";
    } else if (c.type === "signBankForm") {
      if (
        !requiresSignature ||
        !f.generated ||
        f.signedAt ||
        doc.status !== "Сформирован" ||
        !c.confirmed ||
        !c.signer.trim()
      )
        throw new Error("Сначала сформируйте документ и подтвердите подписание");
      f.signedAt = now();
      f.signer = c.signer.trim();
      f.signatureId = "ACK-" + crypto.randomUUID().toUpperCase();
      doc.status = "Подтверждён";
      action = "Документ подтверждён";
    } else if (c.type === "submitBankForm") {
      if (
        !f.generated ||
        f.submittedAt ||
        (requiresSignature ? !f.signedAt || doc.status !== "Подтверждён" : doc.status !== "Сформирован")
      )
        throw new Error(requiresSignature ? "Сначала подпишите документ" : "Сначала сформируйте анкету");
      f.submittedAt = now();
      doc.status = "На проверке";
      action = "Документ отправлен оператору на проверку";
    } else {
      if (doc.status !== "На проверке" || (requiresSignature && !f.signedAt) || !f.generated || !f.submittedAt)
        throw new Error("Документ не отправлен на проверку");
      if (!c.accept && !c.comment.trim()) throw new Error("Укажите причину возврата");
      doc.notes = c.comment;
      doc.status = c.accept ? "Принят" : "На доработке";
      action = c.accept ? "Оператор принял документ" : "Оператор вернул документ на доработку";
      if (!c.accept) {
        f.previous.push({
          resolvedValues: f.resolvedValues,
          signatureId: f.signatureId,
          submittedAt: f.submittedAt,
          text: f.generated,
          signedAt: f.signedAt,
          signer: f.signer || "",
          comment: c.comment,
        });
        delete f.generated;
        delete f.resolvedValues;
        delete f.signedAt;
        delete f.signer;
        delete f.submittedAt;
        delete f.signatureId;
        f.currentStep = 0;
      }
    }
    f.lastActivityAt = now();
    f.events = [...(f.events || []), { action, at: f.lastActivityAt }].slice(-100);
    f.revision++;
    doc.updated = f.lastActivityAt;
    entity = doc.id;
  }
  return { entity, action };
}
