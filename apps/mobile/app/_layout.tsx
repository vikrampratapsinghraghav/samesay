import * as SplashScreen from "expo-splash-screen";
import { AppRoot, RootNavigator } from "../src/app-shell/index.ts";

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <AppRoot>
      <RootNavigator />
    </AppRoot>
  );
}
