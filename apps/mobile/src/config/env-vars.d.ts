// The build-time variables the app and app.config.ts read. Named here so they're typed strings
// (Expo's and Node's process typings merge into an index that type-checks as `any`).
declare namespace NodeJS {
  interface ProcessEnv {
    readonly EXPO_PUBLIC_API_MODE?: string;
    readonly EXPO_PUBLIC_API_URL?: string;
    readonly EXPO_PUBLIC_SUPABASE_URL?: string;
    readonly EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string;
    readonly IOS_BUILD_NUMBER?: string;
  }
}
