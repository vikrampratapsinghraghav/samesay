/** The app shell: providers, services, session gate, logger. Routes and features import from here. */
export { AppRoot, RootNavigator } from "./root.tsx";
export { logger } from "./logger.ts";
export { useGate, useOnboarding, useUserId, type Gate } from "./session.tsx";
export { useAppServices } from "./use-app-services.tsx";
export type { AppServices } from "./services.ts";
export { usePlaceCall } from "./use-place-call.ts";
export { endActionFor } from "./call-bridge-model.ts";
