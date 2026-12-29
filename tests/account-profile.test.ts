import test from "node:test";
import assert from "node:assert/strict";
import { defaultProfile, updateAccountProfile, type ProfileStore } from "../apps/core-api/application/account-profile";
import { newWorkspace } from "../apps/core-api/domain/empty-workspace";
import { ConflictError } from "../apps/core-api/domain/conflict";
import type { Identity } from "../packages/contracts/identity";
import type { CustomerProfile } from "../packages/contracts";

const user: Identity = { id: "test-account", email: "test@example.test", role: "customer", mustChange: false };
test("concurrent notification and profile changes merge using the latest revision", async () => {
  let profile: CustomerProfile | null = defaultProfile(user.email);
  let revision = 0;
  let collision = true;
  const store: ProfileStore = {
    async read() {
      return { profile: structuredClone(profile), revision: String(revision) };
    },
    async compareAndSave(_id, expected, next) {
      if (collision) {
        collision = false;
        profile = {
          ...defaultProfile(user.email),
          notificationPreferences: { read: ["existing"], muted: ["Финансы"] },
        };
        revision++;
      }
      if (String(revision) !== expected) return false;
      profile = next;
      revision++;
      return true;
    },
  };
  await updateAccountProfile(store, newWorkspace(), user, {
    type: "saveProfile",
    profile: { ...defaultProfile("untrusted@example.test"), fullName: "New name" },
  });
  assert.equal(profile?.fullName, "New name");
  assert.equal(profile?.email, user.email);
  assert.deepEqual(profile?.notificationPreferences, { read: ["existing"], muted: ["Финансы"] });
});

test("notification update preserves concurrent profile edit and retries are bounded", async () => {
  let profile = defaultProfile(user.email),
    revision = 0,
    writes = 0;
  const store: ProfileStore = {
    async read() {
      return { profile: structuredClone(profile), revision: String(revision) };
    },
    async compareAndSave(_id, expected, next) {
      if (++writes === 1) {
        profile = { ...profile, phone: "updated" };
        revision++;
      }
      if (String(revision) !== expected) return false;
      profile = next;
      revision++;
      return true;
    },
  };
  await updateAccountProfile(store, newWorkspace(), user, { type: "setNotificationCategories", muted: ["Документы"] });
  assert.equal(profile.phone, "updated");
  assert.deepEqual(profile.notificationPreferences?.muted, ["Документы"]);
  let attempts = 0;
  await assert.rejects(
    updateAccountProfile(
      {
        ...store,
        async compareAndSave() {
          attempts++;
          return false;
        },
      },
      newWorkspace(),
      user,
      { type: "setNotificationCategories", muted: [] },
    ),
    ConflictError,
  );
  assert.equal(attempts, 4);
});
