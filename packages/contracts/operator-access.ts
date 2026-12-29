import type { Config } from "./crm";
import {
  actionKeys,
  actionSection,
  operatorRights,
  type OperatorAccess,
  type OperatorRight,
} from "./operator-access-schema";
export * from "./operator-access-schema";
export type OperatorProfile = {
  employeeId: string;
  name: string;
  role: string;
  rights: OperatorRight[];
  access: OperatorAccess;
  allowedMoves: Record<string, string[]>;
  reportRows: { stage: string; count: number; amount?: number }[];
  bankReadyIds: string[];
  queue?: { active: number; limit: number; assignedToday: number };
};
type Role = Config["roles"][number];
/** Legacy flags had precisely three effective permissions. Never silently activate formerly inert rights. */
export function roleAccess(role?: Role): OperatorAccess {
  if (role?.access) {
    const sections = operatorRights.filter((r) => role.access!.sections.includes(r));
    return {
      scope: role.access.scope,
      sections,
      actions: actionKeys.filter(
        (a) =>
          role.access!.actions.includes(a) &&
          sections.includes(actionSection[a]) &&
          (a !== "finalDocument" || sections.includes("Финансы")),
      ),
    };
  }
  const sales = !!role?.rights.includes("Заявки"),
    docs = sales && !!role?.rights.includes("Документы"),
    finance = sales && !!role?.rights.includes("Финансы");
  return {
    scope: "own",
    sections: [
      ...(sales ? (["Заявки"] as const) : []),
      ...(docs ? (["Документы"] as const) : []),
      ...(finance ? (["Финансы"] as const) : []),
    ],
    actions: [
      ...(sales ? (["queue", "move", "comment"] as const) : []),
      ...(docs ? (["sendDocuments", "reviewDocuments", "bankStatus"] as const) : []),
      ...(finance ? (["invoice"] as const) : []),
      ...(docs && finance ? (["finalDocument"] as const) : []),
    ],
  };
}
export function accessForEmployee(config: Config, employee: Config["people"][number]): OperatorAccess {
  const roles = config.roles.filter((r) => r.name === employee.role);
  return roleAccess(roles.length === 1 ? roles[0] : undefined);
}
