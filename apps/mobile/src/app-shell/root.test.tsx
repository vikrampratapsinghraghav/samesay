import { createMockAuth } from "@samesay/core/mock";
import { makeQueryClient } from "@samesay/core";
import { renderRouter, screen } from "expo-router/testing-library";
import { Text } from "react-native";
import { createFakePorts } from "../platform/index.ts";
import { AppProviders } from "./providers.tsx";
import { RootNavigator } from "./root.tsx";
import type { AppServices } from "./services.ts";
import { createTestServices } from "./testing.tsx";

jest.mock("expo-splash-screen", () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
}));

function routesFor(services: AppServices) {
  const client = makeQueryClient();
  return {
    _layout: () => (
      <AppProviders services={services} ports={createFakePorts()} client={client} scheme="light">
        <RootNavigator />
      </AppProviders>
    ),
    "(auth)/index": () => <Text>Welcome</Text>,
    "(onboarding)/index": () => <Text>Pick a name</Text>,
    "(main)/index": () => <Text>Chats</Text>,
  };
}

describe("RootNavigator", () => {
  it("opens the app for someone signed in", async () => {
    await renderRouter(routesFor(createTestServices()), { initialUrl: "/" });
    expect(await screen.findByText("Chats")).toBeOnTheScreen();
  });

  it("only offers sign-in when signed out", async () => {
    const auth = createMockAuth();
    await auth.signOut();
    await renderRouter(routesFor(createTestServices({ auth })), {
      initialUrl: "/",
    });
    expect(await screen.findByText("Welcome")).toBeOnTheScreen();
    expect(screen.queryByText("Chats")).toBeNull();
  });

  it("sends a new account to onboarding", async () => {
    await renderRouter(routesFor(createTestServices({ newAccount: true })), {
      initialUrl: "/",
    });
    expect(await screen.findByText("Pick a name")).toBeOnTheScreen();
  });
});
