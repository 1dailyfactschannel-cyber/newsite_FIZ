import type { Command, Snapshot } from "../../../packages/contracts";
import type { Identity } from "../../../packages/contracts/identity";
import { noticeFeed } from "../../../packages/contracts/notifications";
import { lifecycleAlerts } from "../../../packages/contracts/lifecycle";
import { lineDay } from "../../../packages/contracts/operator-routing";
import { getCRM } from "../../../packages/contracts/crm-view";
import { sanitizeHtml } from "../domain/content";
import { ConflictError } from "../domain/conflict";
import { defaultProfile, updateAccountProfile, type ProfileStore } from "./account-profile";
import { catalog } from "./catalog";
import { permitted, project } from "./access";
import { applyCommand } from "./commands";
import { accountDataBytes, checkDevQuota } from "./dev-quota";
import { ownsCustomer } from "./customer-ownership";

export class AccessDenied extends Error {}
export type CoreStore = {
  read(): Promise<{ data: Snapshot; version: number }>;
  save(version: number, data: Snapshot): Promise<void>;
  profiles: ProfileStore;
  media(id: string): Promise<{ owner: string | null; mime: string; publication?: boolean } | undefined>;
};

export async function getCoreState(store: CoreStore, user: Identity | null, isSite: boolean) {
  const { data } = await store.read();
  data.articles = data.articles.map((a) => ({ ...a, body: sanitizeHtml(a.body) }));
  if (isSite) return { data: catalog(data), signedIn: user?.role === "customer" };
  if (!user) throw new AccessDenied("Требуется вход");
  const view = project(data, user);
  const account = await store.profiles.read(user.id);
  if (user.role === "customer") view.profile = account.profile ?? defaultProfile(user.email);
  const serviceToday = lineDay(new Date().toISOString(), getCRM(data).config.timezone);
  const serviceAlerts = lifecycleAlerts(view.orders, serviceToday, true, {
    devices: view.devices,
    customer: user.role === "customer" ? view.profile : undefined,
  });
  const preferences = account.profile?.notificationPreferences ?? { read: [], muted: [] };
  const notificationCenter = noticeFeed(
    view,
    user.role === "customer"
      ? serviceAlerts
      : lifecycleAlerts(view.orders, serviceToday, false, { devices: view.devices }),
    preferences,
    user.role,
    view.profile,
  );
  return {
    data: {
      ...view,
      notificationCenter,
      notificationMuted: preferences.muted,
      serviceToday,
      serviceAlerts,
      fiscalReminderIds: serviceAlerts.filter((a) => a.kind === "fiscal").map((a) => a.orderId),
    },
    signedIn: true,
  };
}

function existingPublication(data: Snapshot, url: string) {
  return (
    data.articles.some((article) => article.cover === url || article.body.includes('src="' + url + '"')) ||
    data.catalogModels?.some((model) => model.photo === url)
  );
}
function publicationAllowed(
  data: Snapshot,
  user: Identity,
  id: string,
  asset: Awaited<ReturnType<CoreStore["media"]>>,
) {
  return (
    !!asset &&
    asset.owner === user.id &&
    asset.mime.startsWith("image/") &&
    (asset.publication === true || (asset.publication === undefined && existingPublication(data, "/api/media/" + id)))
  );
}

function attachedFile(c: Command) {
  switch (c.type) {
    case "saveTemplate":
      return c.template.docxUrl;
    case "saveCatalogModel":
      return c.model.photo;
    case "sendTicketMessage":
      return c.attachment;
    case "publishFinalDocument":
      return c.file.url;
    case "saveArticle":
      return c.article.cover;
    default:
      return "";
  }
}

export async function executeCoreCommand(store: CoreStore, user: Identity, c: Command) {
  const { data, version } = await store.read();
  if (!permitted(data, user, c)) throw new AccessDenied("Недостаточно прав");
  if (c.type === "createOrder" && c.catalogRevision === undefined)
    throw new ConflictError("Обновите страницу для подтверждения актуального каталога.");
  if (c.type === "readNotifications" || c.type === "setNotificationCategories" || c.type === "saveProfile")
    return updateAccountProfile(store.profiles, data, user, c);

  if (c.type === "saveArticle") {
    const urls = [...sanitizeHtml(c.article.body).matchAll(/<img src="\/api\/media\/([a-f0-9-]+)"/g)].map(
      (match) => match[1],
    );
    for (const id of new Set(urls)) {
      const asset = await store.media(id);
      if (!publicationAllowed(data, user, id, asset)) throw new AccessDenied("Файл публикации недоступен");
    }
  }
  const file = attachedFile(c);
  if (file) {
    const id = file.split("/").pop() || "";
    const asset = await store.media(id);
    if (
      !asset ||
      (["saveCatalogModel", "saveArticle"].includes(c.type) && !publicationAllowed(data, user, id, asset)) ||
      (c.type === "saveTemplate" &&
        asset.mime !== "application/vnd.openxmlformats-officedocument.wordprocessingml.document") ||
      (user.role !== "admin" && asset.owner !== user.id)
    )
      throw new AccessDenied("Файл недоступен");
  }
  if (c.type === "signBankForm") c = { ...c, signer: user.email };
  const boundedAccount = user.role === "customer" || user.role === "service";
  const before = boundedAccount ? accountDataBytes(data, user) : 0;
  const previousAudit = data.audit[0]?.id;
  const result = applyCommand(data, c, user);
  if (c.type === "dispatchQueue" && data.audit[0]?.id === previousAudit) return result;
  if (c.type === "createTicket" && user.role === "customer") {
    const ticket = data.tickets.find((t) => t.id === result.id);
    if (ticket) {
      const owner = c.orderId ? data.orders.find((o) => o.id === c.orderId)?.customerId : undefined;
      ticket.customerId = data.customers.find(
        (x) => ownsCustomer(x, user) && (owner ? x.id === owner : x.name === c.customer),
      )?.id;
    }
  }
  if (boundedAccount) checkDevQuota(before, accountDataBytes(data, user));
  await store.save(version, data);
  return result;
}
