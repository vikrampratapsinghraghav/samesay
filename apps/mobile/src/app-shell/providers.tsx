import { CoreServicesProvider } from "@samesay/core";
import type { QueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { PortsProvider, type Ports } from "../platform/index.ts";
import { ThemeProvider } from "../ui/index.ts";
import { ErrorBoundary } from "./error-boundary.tsx";
import type { AppServices } from "./services.ts";
import { OnboardingProvider } from "./session.tsx";
import { AppServicesProvider } from "./use-app-services.tsx";

/** Everything screens need above them: safe areas, theme, services, native ports, onboarding. */
export function AppProviders({
  services,
  ports,
  client,
  scheme,
  children,
}: {
  services: AppServices;
  ports: Ports;
  client?: QueryClient;
  scheme?: "light" | "dark";
  children: ReactNode;
}) {
  return (
    <SafeAreaProvider>
      <ThemeProvider {...(scheme ? { scheme } : {})}>
        <ErrorBoundary>
          <AppServicesProvider services={services}>
            <CoreServicesProvider services={services} {...(client ? { client } : {})}>
              <PortsProvider ports={ports}>
                <OnboardingProvider>{children}</OnboardingProvider>
              </PortsProvider>
            </CoreServicesProvider>
          </AppServicesProvider>
        </ErrorBoundary>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
