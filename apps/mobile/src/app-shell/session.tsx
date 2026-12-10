import { keys, needsProfile, useServices } from "@samesay/core";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

/**
 * Where the app should be: still reading the saved session, signed out, picking a name and
 * username (and language), or in the app.
 */
export type Gate = "loading" | "signed-out" | "onboarding" | "ready";

type Onboarding = { active: boolean; setActive: (active: boolean) => void };
const OnboardingContext = createContext<Onboarding>({
  active: false,
  setActive: () => undefined,
});

/** Keeps onboarding open from the profile step through the setup step, even once a username exists. */
export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(false);
  return <OnboardingContext value={{ active, setActive }}>{children}</OnboardingContext>;
}

export const useOnboarding = () => useContext(OnboardingContext);

/** The signed-in user id: undefined until the saved session is read. Clears the cache on sign-out. */
export function useUserId(): string | null | undefined {
  const { auth } = useServices();
  const client = useQueryClient();
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  useEffect(
    () =>
      auth.onChange((id) => {
        setUserId((previous) => {
          // Someone else may sign in next: drop everything cached for the last account.
          if (previous && previous !== id) client.clear();
          return id;
        });
      }),
    [auth, client],
  );
  return userId;
}

export function useGate(): Gate {
  const { api } = useServices();
  const userId = useUserId();
  const onboarding = useOnboarding();
  const me = useQuery({
    queryKey: keys.me,
    queryFn: api.getMe,
    enabled: Boolean(userId),
  });
  if (userId === undefined) return "loading";
  if (userId === null) return "signed-out";
  if (me.isPending) return "loading";
  // Couldn't read your profile (offline): go in; screens show what's wrong and retry.
  if (!me.data) return "ready";
  if (onboarding.active || needsProfile(me.data)) return "onboarding";
  return "ready";
}
