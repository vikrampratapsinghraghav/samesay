import type { Account, AccountStore } from "../../data/account-store.js";
import type { ProfileStore } from "../../data/profile-store.js";
import type { RateLimitStore } from "../../data/rate-limit-store.js";
import { StoreRefusal } from "../../data/store-refusal.js";
import {
  CHAT_BUDGET_WINDOW_SECONDS,
  CHAT_CHARACTERS_PER_DAY,
  TRANSLATION_SECONDS_PER_DAY,
  chatBudgetKey,
} from "../../domain/translation-budget.js";
import { isPlaceholderUsername } from "../../domain/username.js";
import {
  ConflictError,
  NotFoundError,
  RateLimitedError,
  ValidationError,
} from "../../errors/app-error.js";
import type { Logger } from "../../lib/logger.js";

/** How often a username may change: people find each other by it, so it shouldn't churn. */
const USERNAME_CHANGE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Your account as the API returns it (`{ me }`). */
export interface Me {
  id: string;
  name: string;
  username: string;
  lang: string;
  isGuest: boolean;
  hasVoice: boolean;
  /** null: the username can change now. */
  usernameChangeableAt: Date | null;
  phone: string | null;
  translation: { callSecondsLeft: number; chatCharactersLeft: number };
}

/** Your own profile, name and language, and your username (at most once every 30 days). */
export function createAccount({
  accounts,
  calls,
  budget,
  logger,
  now = () => new Date(),
  beforeDelete,
}: {
  accounts: AccountStore;
  calls: Pick<ProfileStore, "translatedSecondsToday">;
  budget: Pick<RateLimitStore, "peek">;
  logger?: Logger;
  now?: () => Date;
  /** Removes your own voice (database and provider) first; a failure is logged, never blocking. */
  beforeDelete?: (userId: string) => Promise<void>;
}) {
  async function view(account: Account): Promise<Me> {
    const tier = account.isGuest ? "guest" : "user";
    const chatMax = CHAT_CHARACTERS_PER_DAY[tier];
    const [usedSeconds, chatLeft] = await Promise.all([
      calls.translatedSecondsToday(account.id),
      budget.peek(chatBudgetKey(account.id), chatMax, CHAT_BUDGET_WINDOW_SECONDS),
    ]);
    const changeable = account.usernameChangedAt
      ? new Date(+account.usernameChangedAt + USERNAME_CHANGE_DAYS * DAY_MS)
      : null;
    return {
      id: account.id,
      name: account.name,
      username: account.username,
      lang: account.lang,
      isGuest: account.isGuest,
      hasVoice: account.hasVoice,
      usernameChangeableAt: changeable && changeable > now() ? changeable : null,
      phone: account.phone,
      translation: {
        callSecondsLeft: Math.max(0, TRANSLATION_SECONDS_PER_DAY[tier] - usedSeconds),
        chatCharactersLeft: Math.min(chatMax, Math.max(0, chatLeft)),
      },
    };
  }

  async function me(userId: string): Promise<Me> {
    const account = await accounts.me(userId);
    if (!account) throw new NotFoundError("Account not found");
    return view(account);
  }

  return {
    me,

    async update(userId: string, changes: { name?: string; lang?: string }): Promise<Me> {
      await accounts.update(userId, changes);
      return me(userId);
    },

    async usernameAvailable(userId: string, username: string): Promise<boolean> {
      if (isPlaceholderUsername(username)) return false;
      const owner = await accounts.usernameOwner(username);
      return owner === null || owner === userId;
    },

    async changeUsername(userId: string, username: string): Promise<Me> {
      try {
        await accounts.setUsername(userId, username);
      } catch (err) {
        if (!(err instanceof StoreRefusal)) throw err;
        if (err.code === "USERNAME_TAKEN") throw new ConflictError("That username is taken");
        if (err.code === "TOO_SOON") {
          throw new RateLimitedError(
            `You can change your username once every ${String(USERNAME_CHANGE_DAYS)} days`,
          );
        }
        if (err.code === "USERNAME_INVALID") {
          throw new ValidationError("Usernames are 3–30 letters, digits or _");
        }
        if (err.code === "NO_PROFILE") throw new NotFoundError("Account not found");
        throw err;
      }
      logger?.info("username changed", { userId });
      return me(userId);
    },

    /** Deletes the account for good; the app signs out afterwards. */
    async deleteAccount(userId: string): Promise<void> {
      await beforeDelete?.(userId).catch((err: unknown) => {
        logger?.warn("voice not removed before account deletion", {
          userId,
          error: err instanceof Error ? err.message : String(err),
        });
      });
      await accounts.remove(userId);
      logger?.info("account deleted", { userId });
    },
  };
}

export type AccountUseCases = ReturnType<typeof createAccount>;
