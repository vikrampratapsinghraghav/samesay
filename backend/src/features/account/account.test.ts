import { describe, expect, it } from "vitest";
import type { Account, AccountStore } from "../../data/account-store.js";
import { StoreRefusal } from "../../data/store-refusal.js";
import {
  CHAT_CHARACTERS_PER_DAY,
  TRANSLATION_SECONDS_PER_DAY,
} from "../../domain/translation-budget.js";
import { createLogger } from "../../lib/logger.js";
import { createAccount } from "./account.js";

const ID = "a1000000-0000-4000-8000-000000000001";
const OTHER = "b1000000-0000-4000-8000-000000000001";
const NOW = new Date("2026-12-03T12:00:00Z");

function setup({
  account = {},
  refusal,
  translatedSeconds = 600,
  chatLeft = 1500,
  beforeDelete,
}: {
  account?: Partial<Account>;
  refusal?: "USERNAME_TAKEN" | "TOO_SOON" | "USERNAME_INVALID" | "NO_PROFILE";
  translatedSeconds?: number;
  chatLeft?: number;
  beforeDelete?: (userId: string) => Promise<void>;
} = {}) {
  let me: Account | null = {
    id: ID,
    name: "Vikram",
    username: "u0123456789abcdef0123456789abc",
    lang: "en",
    isGuest: false,
    hasVoice: false,
    phone: "+998901234567",
    usernameChangedAt: null,
    ...account,
  };
  const owners = new Map([["anna", OTHER]]);
  const logs: Record<string, unknown>[] = [];
  const accounts: AccountStore = {
    me: () => Promise.resolve(me),
    update: (_id, { name, lang }) => {
      if (me) me = { ...me, ...(name ? { name } : {}), ...(lang ? { lang } : {}) };
      return Promise.resolve();
    },
    usernameOwner: (u) => Promise.resolve(owners.get(u) ?? (me?.username === u ? ID : null)),
    setUsername: (_id, username) => {
      if (refusal) return Promise.reject(new StoreRefusal(refusal));
      if (me) me = { ...me, username, usernameChangedAt: NOW };
      return Promise.resolve();
    },
    remove: () => {
      me = null;
      return Promise.resolve();
    },
  };
  const useCases = createAccount({
    accounts,
    calls: { translatedSecondsToday: () => Promise.resolve(translatedSeconds) },
    budget: { peek: (_key, max) => Promise.resolve(Math.min(max, chatLeft)) },
    logger: createLogger({
      level: "debug",
      write: (l) => logs.push(JSON.parse(l) as Record<string, unknown>),
    }),
    now: () => NOW,
    ...(beforeDelete ? { beforeDelete } : {}),
  });
  return {
    account: useCases,
    logs,
    clear: () => {
      me = null;
    },
  };
}

describe("account", () => {
  it("shows your profile, phone and what's left of today's translation", async () => {
    const { account } = setup();
    expect(await account.me(ID)).toEqual({
      id: ID,
      name: "Vikram",
      username: "u0123456789abcdef0123456789abc",
      lang: "en",
      isGuest: false,
      hasVoice: false,
      phone: "+998901234567",
      usernameChangeableAt: null,
      translation: {
        callSecondsLeft: TRANSLATION_SECONDS_PER_DAY.user - 600,
        chatCharactersLeft: 1500,
      },
    });
  });

  it("guests get the guest budget, never below zero", async () => {
    const { account } = setup({
      account: { isGuest: true, phone: null },
      translatedSeconds: TRANSLATION_SECONDS_PER_DAY.guest + 50,
      chatLeft: -20,
    });
    expect((await account.me(ID)).translation).toEqual({
      callSecondsLeft: 0,
      chatCharactersLeft: 0,
    });
  });

  it("caps the chat budget at the guest allowance", async () => {
    const { account } = setup({ account: { isGuest: true }, chatLeft: 99_999 });
    expect((await account.me(ID)).translation.chatCharactersLeft).toBe(
      CHAT_CHARACTERS_PER_DAY.guest,
    );
  });

  it("says when the username can change again, 30 days after the last change", async () => {
    const { account } = setup({ account: { usernameChangedAt: new Date("2026-12-01T12:00:00Z") } });
    expect((await account.me(ID)).usernameChangeableAt).toEqual(new Date("2026-12-31T12:00:00Z"));
  });

  it("a change more than 30 days ago means it can change now", async () => {
    const { account } = setup({ account: { usernameChangedAt: new Date("2026-10-01T12:00:00Z") } });
    expect((await account.me(ID)).usernameChangeableAt).toBeNull();
  });

  it("no profile is a 404", async () => {
    const { account, clear } = setup();
    clear();
    await expect(account.me(ID)).rejects.toMatchObject({ status: 404 });
  });

  it("updates name and language and returns the new profile", async () => {
    const { account } = setup();
    expect(await account.update(ID, { name: "Vik", lang: "uz" })).toMatchObject({
      name: "Vik",
      lang: "uz",
    });
  });

  it("a free username is available; yours counts as available too", async () => {
    const { account } = setup({ account: { username: "vikram" } });
    expect(await account.usernameAvailable(ID, "vikram_s")).toBe(true);
    expect(await account.usernameAvailable(ID, "vikram")).toBe(true);
  });

  it("someone else's username, or a placeholder-looking one, is not available", async () => {
    const { account } = setup();
    expect(await account.usernameAvailable(ID, "anna")).toBe(false);
    expect(await account.usernameAvailable(ID, "u0123456789ab")).toBe(false);
  });

  it("changes the username and logs it with ids only", async () => {
    const { account, logs } = setup();
    const me = await account.changeUsername(ID, "vikram");
    expect(me).toMatchObject({
      username: "vikram",
      usernameChangeableAt: new Date("2027-01-02T12:00:00Z"),
    });
    expect(logs).toContainEqual(expect.objectContaining({ msg: "username changed", userId: ID }));
    expect(JSON.stringify(logs)).not.toContain("vikram");
  });

  it.each([
    ["USERNAME_TAKEN", 409, "That username is taken"],
    ["TOO_SOON", 429, "You can change your username once every 30 days"],
    ["USERNAME_INVALID", 400, "Usernames are 3–30 letters, digits or _"],
    ["NO_PROFILE", 404, "Account not found"],
  ] as const)("the database's %s becomes a %i", async (refusal, status, message) => {
    const { account } = setup({ refusal });
    await expect(account.changeUsername(ID, "anna")).rejects.toMatchObject({ status, message });
  });

  it("deletes the account and logs it with the id only", async () => {
    const { account, logs } = setup();
    await account.deleteAccount(ID);
    await expect(account.me(ID)).rejects.toMatchObject({ status: 404 });
    expect(logs).toContainEqual(expect.objectContaining({ msg: "account deleted", userId: ID }));
  });

  it("removes your own voice first; if that fails the account is still deleted", async () => {
    const seen: string[] = [];
    const ok = setup({
      beforeDelete: (id) => {
        seen.push(id);
        return Promise.resolve();
      },
    });
    await ok.account.deleteAccount(ID);
    expect(seen).toEqual([ID]);

    const broken = setup({ beforeDelete: () => Promise.reject(new Error("provider down")) });
    await expect(broken.account.deleteAccount(ID)).resolves.toBeUndefined();
    await expect(broken.account.me(ID)).rejects.toMatchObject({ status: 404 });
    expect(broken.logs).toContainEqual(
      expect.objectContaining({ msg: "voice not removed before account deletion", userId: ID }),
    );
  });
});
