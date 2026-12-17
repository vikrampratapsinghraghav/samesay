import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createContext, useContext, useState, type ReactNode } from "react";
import type { Auth } from "../api/auth.ts";
import type { Api } from "../api/endpoints.ts";
import { isApiError } from "../api/errors.ts";
import type { LiveEvents } from "../api/live-events.ts";
import type { PushTokens } from "../lib/push.ts";

/**
 * What the shared query hooks need. Each app builds these once at start-up (live or mock) and may
 * add its own platform services on top; native things are injected, never imported here.
 */
export type CoreServices = {
  api: Api;
  auth: Auth;
  live: LiveEvents;
  /** This phone's push tokens (none on the web). */
  push: PushTokens;
  /** This install's id: sent when answering a call and when registering for push. */
  deviceId: () => string;
};

const CoreServicesContext = createContext<CoreServices | null>(null);

/** Retry network blips, never a 4xx (the answer won't change). */
function shouldRetry(failures: number, error: unknown): boolean {
  if (isApiError(error) && error.status >= 400 && error.status < 500) return false;
  return failures < 2;
}

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: shouldRetry, staleTime: 10_000 },
      mutations: { retry: false },
    },
  });
}

/** Gives the query hooks the API, auth and live updates, plus a query cache. */
export function CoreServicesProvider({
  services,
  children,
  client,
}: {
  services: CoreServices;
  children: ReactNode;
  /** A cache to share (tests, or an app that needs it outside React); a new one by default. */
  client?: QueryClient;
}) {
  const [queryClient] = useState(() => client ?? makeQueryClient());
  return (
    <CoreServicesContext value={services}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </CoreServicesContext>
  );
}

export function useServices(): CoreServices {
  const services = useContext(CoreServicesContext);
  if (!services) throw new Error("useServices needs a CoreServicesProvider above it");
  return services;
}
