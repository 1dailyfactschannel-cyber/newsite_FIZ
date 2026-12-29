"use client";
import { useState } from "react";
import type { Core } from "../../packages/api-client";
import { bankSetup, type Bank } from "../../packages/contracts/banking";
import { BankSetupNotice } from "./bank-setup";
import { Button, Field, Modal, Feedback } from "../../packages/ui";
import { CreateAction } from "../../packages/ui/create-action";
export function BanksManager({ core, initialBank = "" }: { core: Core; initialBank?: string }) {
  const banks = core.data?.banks || [];
  const [selected, setSelected] = useState(initialBank || banks[0]?.id || ""),
    [bank, setBank] = useState<Bank | null>(null);
  const current = banks.find((b) => b.id === selected) || banks[0];
  const canPublish = !!bank?.id && !!core.data && !bankSetup(core.data, bank.id);
  return (
    <div className="stack">
      <Feedback core={core} />
      <div className="banner-note">
        Настройте условия банков и комплекты документов. Изменения условий и шаблонов применяются только к будущим
        заявкам. Новый банк можно сохранить как черновик, даже если документы ещё не добавлены.
      </div>
      <div className="toolbar">
        <select aria-label="Банк" value={current?.id || ""} onChange={(e) => setSelected(e.target.value)}>
          {banks.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name} · {b.active ? "Доступен" : "Скрыт"}
            </option>
          ))}
        </select>
        <CreateAction
          label="Добавить банк"
          onClick={() =>
            setBank({
              id: "",
              name: "",
              rate: "",
              settlement: "",
              terms: "",
              active: false,
              version: 0,
            })
          }
        />
      </div>
      {current && (
        <>
          <div className="card stack">
            <div className="row between wrap">
              <h3>{current.name}</h3>
              <Button variant="secondary" onClick={() => setBank({ ...current })}>
                Изменить условия
              </Button>
            </div>
            <strong>
              {current.rate} · {current.settlement}
            </strong>
            <p>{current.terms}</p>
            <p className="small muted">
              Версия условий {current.version} · {current.active ? "Опубликован" : "Скрыт"}
            </p>
          </div>
          {core.data && <BankSetupNotice data={core.data} bankId={current.id} />}
          <a className="btn secondary" href={"#documents/" + current.id}>
            Документы банка
          </a>
        </>
      )}
      {bank && (
        <Modal title={bank.id ? "Условия банка" : "Новый банк"} onClose={() => setBank(null)}>
          <Feedback core={core} />
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const result = await core.mutate({
                type: "saveBank",
                bank: { ...bank, active: canPublish && bank.active },
              });
              if (result) {
                setSelected(result.id);
                setBank(null);
              }
            }}
          >
            {(["name", "rate", "settlement", "terms"] as const).map((key, i) => (
              <Field
                key={key}
                label={["Название банка", "Ставка эквайринга", "Срок зачисления", "Условия и ограничения"][i]}
              >
                <textarea
                  required
                  maxLength={key === "terms" ? 2000 : 200}
                  value={bank[key]}
                  onChange={(e) => setBank({ ...bank, [key]: e.target.value })}
                />
              </Field>
            ))}
            <label className="check-row">
              <input
                type="checkbox"
                checked={canPublish && bank.active}
                disabled={!canPublish}
                onChange={(e) => setBank({ ...bank, active: e.target.checked })}
              />
              Доступен на сайте и в заявке
            </label>
            {!canPublish &&
              (bank.id && core.data ? (
                <BankSetupNotice data={core.data} bankId={bank.id} />
              ) : (
                <div className="banner-note">
                  Сохраните название и условия банка как черновик. Затем появится ссылка для добавления обязательного
                  шаблона документа.
                </div>
              ))}
            <Button type="submit" disabled={core.busy}>
              {bank.id ? "Сохранить банк" : "Сохранить черновик"}
            </Button>
          </form>
        </Modal>
      )}
    </div>
  );
}
