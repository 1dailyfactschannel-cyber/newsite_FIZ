"use client";
import { useState, type ReactNode } from "react";
import { CreateAction } from "./create-action";
import type { Core } from "../api-client";
import type { Engineer } from "../contracts";
import { Badge, Button, Card, Field, Feedback, Modal, Table } from "./index";

export function Engineers({ core, partner, toolbar }: { core: Core; partner: string; toolbar?: ReactNode }) {
  const [edit, setEdit] = useState<Engineer | null>(null);
  const team = core.data?.engineers.filter((e) => e.partner === partner) || [];
  const open =
    core.data?.tickets.filter(
      (t) => t.partner === partner && t.status !== "Закрыта",
    ) || [];
  const create = () => setEdit({
    id: "", name: "", specialty: "", schedule: "", active: true, partner,
  });
  return (
    <Card title={toolbar ? undefined : "Команда центра"} extra={toolbar ? undefined : <Button onClick={create}>Добавить инженера</Button>}>
      {toolbar && <div className="toolbar">{toolbar}<CreateAction label="Добавить инженера" onClick={create}/></div>}
      <Table
        columns={[
          "Инженер",
          "Специализация",
          "График",
          "В работе",
          "Статус",
          "",
        ]}
        rows={team.map((employee) => [
          employee.name,
          employee.specialty,
          employee.schedule,
          open.filter((ticket) => ticket.engineerId === employee.id).length,
          <Badge key="status">
            {employee.active ? "Доступен" : "Неактивен"}
          </Badge>,
          <Button
            key="edit"
            variant="secondary"
            onClick={() => setEdit(employee)}
          >
            Изменить
          </Button>,
        ])}
      />
      {edit && (
        <Modal
          title={edit.id ? "Карточка инженера" : "Новый инженер"}
          onClose={() => setEdit(null)}
        >
          <Feedback core={core} />
          <form
            className="stack"
            onSubmit={async (event) => {
              event.preventDefault();
              if (await core.mutate({ type: "saveEngineer", engineer: edit }))
                setEdit(null);
            }}
          >
            {(
              [
                ["name", "Имя и фамилия"],
                ["specialty", "Специализация"],
                ["schedule", "График работы"],
              ] as const
            ).map(([key, label]) => (
              <Field key={key} label={label}>
                <input
                  value={edit[key]}
                  required
                  maxLength={200}
                  onChange={(event) =>
                    setEdit({ ...edit, [key]: event.target.value })
                  }
                />
              </Field>
            ))}
            <label className="check-row">
              <input
                type="checkbox"
                checked={edit.active}
                onChange={(event) =>
                  setEdit({ ...edit, active: event.target.checked })
                }
              />
              Доступен для назначения
            </label>
            <Button type="submit" disabled={core.busy}>
              Сохранить
            </Button>
          </form>
        </Modal>
      )}
    </Card>
  );
}
