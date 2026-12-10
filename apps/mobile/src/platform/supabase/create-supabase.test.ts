import type { AppStateStatus } from "react-native";
import { createMemoryStore } from "../secure-store/secure-store.ts";
import { createSupabase } from "./create-supabase.ts";

jest.mock("react-native-url-polyfill/auto", () => ({}));
jest.mock("expo-secure-store", () => ({}));

describe("createSupabase", () => {
  it("refreshes tokens only while the app is in front", () => {
    let onChange: ((s: AppStateStatus) => void) | undefined;
    const client = createSupabase({
      url: "https://example.supabase.co",
      publishableKey: "sb_publishable_test",
      storage: createMemoryStore(),
      appState: {
        addEventListener: (_type, handler) => {
          onChange = handler as (s: AppStateStatus) => void;
          return { remove: () => undefined };
        },
      },
    });
    const start = jest.spyOn(client.auth, "startAutoRefresh").mockResolvedValue();
    const stop = jest.spyOn(client.auth, "stopAutoRefresh").mockResolvedValue();
    onChange?.("active");
    onChange?.("background");
    expect(start).toHaveBeenCalledTimes(1);
    expect(stop).toHaveBeenCalledTimes(1);
  });
});
