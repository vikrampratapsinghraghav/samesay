import { createMockAuth, MockBackend } from "@samesay/core/mock";
import { createNoPush, makeQueryClient, type Auth } from "@samesay/core";
import { render } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { createFakePorts, type Ports } from "../platform/index.ts";
import { AppProviders } from "./providers.tsx";
import type { AppServices } from "./services.ts";

/** Mock services that answer at once; the other person replies after 50 ms. */
export function createTestServices(
  overrides: { auth?: Auth; newAccount?: boolean } = {},
): AppServices & { mock: MockBackend } {
  const mock = new MockBackend({
    latencyMs: 0,
    replyMs: 50,
    newAccount: overrides.newAccount ?? false,
  });
  return {
    api: mock.api,
    auth: overrides.auth ?? createMockAuth(),
    live: mock.events,
    push: createNoPush(),
    deviceId: () => "test-device",
    mode: "mock",
    mock,
  };
}

// Each render's cache and mock timers, torn down after its test so nothing keeps jest running.
const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

/** Renders a screen inside every app provider, with fresh mock services and a fresh cache. */
export async function renderApp(
  ui: ReactElement,
  {
    services = createTestServices(),
    ports = createFakePorts(),
  }: { services?: AppServices; ports?: Ports } = {},
) {
  const client = makeQueryClient();
  const result = await render(
    <AppProviders services={services} ports={ports} client={client} scheme="light">
      {ui}
    </AppProviders>,
  );
  cleanups.push(() => {
    void result.unmount();
    client.clear();
    services.mock?.dispose();
  });
  return { ...result, services, ports, client };
}
