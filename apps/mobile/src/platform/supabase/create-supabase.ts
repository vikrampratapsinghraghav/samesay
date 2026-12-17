import "react-native-url-polyfill/auto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { AppState, type AppStateStatus } from "react-native";
import type { KeyValueStore } from "../secure-store/secure-store.ts";

/**
 * The Supabase client for sign-in and Realtime. The session is kept in the Keychain store it is
 * given; tokens refresh only while the app is in front (Supabase's advice for React Native).
 */
export function createSupabase({
  url,
  publishableKey,
  storage,
  appState = AppState,
}: {
  url: string;
  publishableKey: string;
  storage: KeyValueStore;
  appState?: Pick<typeof AppState, "addEventListener">;
}): SupabaseClient {
  const client = createClient(url, publishableKey, {
    auth: {
      storage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
  appState.addEventListener("change", (state: AppStateStatus) => {
    if (state === "active") void client.auth.startAutoRefresh();
    else void client.auth.stopAutoRefresh();
  });
  return client;
}
