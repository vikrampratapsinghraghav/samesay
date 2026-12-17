import { CoreServicesProvider } from "@samesay/core";
import { createContext, useContext, type ReactNode } from "react";
import type { Services } from "./services.ts";

const ServicesContext = createContext<Services | null>(null);

/** Gives screens the API, auth and live updates (through @samesay/core), plus a query cache. */
export function ServicesProvider({
  services,
  children,
}: {
  services: Services;
  children: ReactNode;
}) {
  return (
    <ServicesContext value={services}>
      <CoreServicesProvider services={services}>{children}</CoreServicesProvider>
    </ServicesContext>
  );
}

/** The app's services: core's plus the web-only ones (recorder, call media, mock backend). */
export function useServices(): Services {
  const services = useContext(ServicesContext);
  if (!services) throw new Error("useServices needs a ServicesProvider above it");
  return services;
}

/** "live" or "mock"; screens rendered without services (gallery, tests) count as mock. */
export function useApiMode(): Services["mode"] {
  return useContext(ServicesContext)?.mode ?? "mock";
}
