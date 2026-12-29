import type { CustomerProfile, Command, Snapshot } from "../../../packages/contracts";
import type { Identity } from "../../../packages/contracts/identity";
import { noticeFeed } from "../../../packages/contracts/notifications";
import { lifecycleAlerts } from "../../../packages/contracts/lifecycle";
import { lineDay } from "../../../packages/contracts/operator-routing";
import { getCRM } from "../../../packages/contracts/crm-view";
import { ConflictError } from "../domain/conflict";
import { project } from "./access";

export type ProfileRecord = { profile: CustomerProfile | null; revision: string | null };
export type ProfileStore = {
  read(id: string): Promise<ProfileRecord>;
  compareAndSave(id: string, revision: string | null, profile: CustomerProfile): Promise<boolean>;
};

export function defaultProfile(email: string): CustomerProfile {
  return { fullName: "", birthDate: "", phone: "", email, telegram: "", max: "", company: "", notifyEmail: true };
}

type ProfileCommand = Extract<Command, { type: "saveProfile" | "readNotifications" | "setNotificationCategories" }>;

export async function updateAccountProfile(
  store: ProfileStore,
  data: Snapshot,
  user: Identity,
  command: ProfileCommand,
) {
  // Profile fields and notification preferences share one persisted record.
  // Re-read and merge after concurrent writes rather than overwriting each other.
  for (let attempt = 0; attempt < 4; attempt++) {
    const { profile, revision } = await store.read(user.id);
    const current = profile ?? defaultProfile(user.email);
    let next: CustomerProfile;
    if (command.type === "saveProfile") {
      next = { ...command.profile, email: user.email, notificationPreferences: current.notificationPreferences };
    } else {
      const preferences = current.notificationPreferences ?? { read: [], muted: [] };
      if (command.type === "readNotifications") {
        const view = project(data, user);
        const today = lineDay(new Date().toISOString(), getCRM(data).config.timezone);
        const alerts = lifecycleAlerts(view.orders, today, user.role === "customer", {
          devices: view.devices,
          customer: user.role === "customer" ? current : undefined,
        });
        const valid = new Set(noticeFeed(view, alerts, preferences, user.role, current).map((n) => n.id));
        next = {
          ...current,
          notificationPreferences: {
            ...preferences,
            read: [...new Set([...command.ids.filter((id) => valid.has(id)), ...preferences.read])].slice(0, 800),
          },
        };
      } else {
        next = { ...current, notificationPreferences: { ...preferences, muted: [...new Set(command.muted)] } };
      }
    }
    if (await store.compareAndSave(user.id, revision, next)) return { id: user.id };
  }
  throw new ConflictError("Профиль изменился. Повторите сохранение.");
}
