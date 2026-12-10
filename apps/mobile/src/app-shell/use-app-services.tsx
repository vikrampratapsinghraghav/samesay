import { createContext, useContext, type ReactNode } from "react";
import type { AppServices } from "./services.ts";

const AppServicesContext = createContext<AppServices | null>(null);

export function AppServicesProvider({
  services,
  children,
}: {
  services: AppServices;
  children: ReactNode;
}) {
  return <AppServicesContext value={services}>{children}</AppServicesContext>;
}

/** The app's services: core's plus the mode and (in mock mode) the in-memory backend. */
export function useAppServices(): AppServices {
  const services = useContext(AppServicesContext);
  if (!services) throw new Error("useAppServices needs an AppServicesProvider above it");
  return services;
}
