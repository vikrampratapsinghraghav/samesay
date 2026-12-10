import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { createMockAuth } from "../mock/mock-auth.ts";
import { MockBackend } from "../mock/mock-backend.ts";
import { createNoPush } from "../lib/push.ts";
import { CoreServicesProvider, makeQueryClient, type CoreServices } from "../queries/provider.tsx";

export type TestServices = CoreServices & { mock: MockBackend };

/** Fresh mock services that answer at once; the other person replies after 50 ms. */
export function mockServices(): TestServices {
  const mock = new MockBackend({ latencyMs: 0, replyMs: 50 });
  return {
    api: mock.api,
    auth: createMockAuth(),
    live: mock.events,
    push: createNoPush(),
    deviceId: () => "test-device",
    mock,
  };
}

/** Renders hooks' test components with mock services and a fresh cache. */
export function renderWithServices(
  ui: ReactNode,
  { services = mockServices() }: { services?: TestServices } = {},
) {
  const result = render(
    <CoreServicesProvider services={services} client={makeQueryClient()}>
      {ui}
    </CoreServicesProvider>,
  );
  return { ...result, services };
}

/** A wrapper for renderHook: mock services and a fresh cache. */
export function wrapperFor(services: TestServices) {
  const client = makeQueryClient();
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <CoreServicesProvider services={services} client={client}>
        {children}
      </CoreServicesProvider>
    );
  };
}
