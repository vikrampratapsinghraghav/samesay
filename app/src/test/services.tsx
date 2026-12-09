import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { createMockAuth } from "../api/auth.ts";
import { createFakeMedia } from "../calls/fake-media.ts";
import { createNoPush } from "../lib/push.ts";
import { createFakeRecorder } from "../lib/recorder.ts";
import { MockBackend } from "../api/mock-backend.ts";
import { ServicesProvider } from "../api/provider.tsx";
import type { Services } from "../api/services.ts";
import { NavProvider, type Route } from "../lib/nav.tsx";

/** Fresh mock services that answer at once; the other person replies after 50 ms. */
export function mockServices(): Services {
  const mock = new MockBackend({ latencyMs: 0, replyMs: 50 });
  return {
    api: mock.api,
    auth: createMockAuth(),
    live: mock.events,
    media: createFakeMedia(),
    mock,
    mode: "mock",
    push: createNoPush(),
    recorder: createFakeRecorder(),
  };
}

/** Renders a screen with mock services and navigation, as the app does. */
export function renderWithServices(
  ui: ReactNode,
  {
    route = { screen: "chats" },
    services = mockServices(),
  }: { route?: Route; services?: Services } = {},
) {
  const result = render(
    <ServicesProvider services={services}>
      <NavProvider initial={route}>{ui}</NavProvider>
    </ServicesProvider>,
  );
  return { ...result, services };
}
