import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createContext, useContext, useState, type ReactNode } from "react";
import { isApiError } from "./errors.ts";
import type { Services } from "./services.ts";

const ServicesContext = createContext<Services | null>(null);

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

/** Gives screens the API, auth and live updates, plus a query cache. */
export function ServicesProvider({
  services,
  children,
}: {
  services: Services;
  children: ReactNode;
}) {
  const [queryClient] = useState(makeQueryClient);
  return (
    <ServicesContext value={services}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </ServicesContext>
  );
}

export function useServices(): Services {
  const services = useContext(ServicesContext);
  if (!services) throw new Error("useServices needs a ServicesProvider above it");
  return services;
}

/** "live" or "mock"; screens rendered without services (gallery, tests) count as mock. */
export function useApiMode(): Services["mode"] {
  return useContext(ServicesContext)?.mode ?? "mock";
}
