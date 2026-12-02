import { useState } from "react";
import { Alert } from "../components/ui/alert.tsx";
import { Button } from "../components/ui/button.tsx";
import { Header } from "../components/ui/header.tsx";
import {
  ProfileCard,
  SettingsGroup,
  SettingsRow,
  SettingsSwitchRow,
  SettingsTile,
  SettingsTiles,
} from "../components/ui/settings.tsx";
import { Sheet } from "../components/ui/sheet.tsx";
import { SkeletonBar } from "../components/ui/skeleton.tsx";
import { TabBar } from "../components/ui/tab-bar.tsx";
import { Toast } from "../components/ui/toast.tsx";
import { useNav } from "../lib/nav.tsx";
import styles from "./settings-screen.module.css";

export const SETTINGS_STATES = ["default", "loading", "saving", "error", "sign-out"] as const;
type SettingsState = (typeof SETTINGS_STATES)[number];

function SettingsLoading() {
  return (
    <div role="status" aria-label="Loading settings" className={styles.loading}>
      {[0, 1, 2].map((i) => (
        <div key={i} className={styles.loadingCard}>
          <SkeletonBar width="45%" />
          <SkeletonBar width="70%" />
        </div>
      ))}
    </div>
  );
}

/** Profile, language and voice tiles, call and app settings, Sign out (SPEC 4.15). */
export function SettingsScreen({ state = "default" }: { state?: SettingsState }) {
  const { go } = useNav();
  const [translate, setTranslate] = useState(true);
  const [captions, setCaptions] = useState(true);
  const [confirmSignOut, setConfirmSignOut] = useState(state === "sign-out");
  return (
    <div className={styles.screen}>
      <Header title="Settings" />
      <main className={styles.body}>
        {state === "loading" ? (
          <SettingsLoading />
        ) : (
          <>
            {state === "error" && (
              <Alert kind="error">
                Couldn't save your settings. Check your connection and try again.
              </Alert>
            )}
            <ProfileCard name="Vikram" phone="+971 50 123 4567" />
            <SettingsTiles>
              <SettingsTile icon="translate" title="My language" value="English" />
              <SettingsTile
                icon="voice"
                title="My voice"
                value="Recorded"
                onOpen={() => {
                  go({ screen: "setup" });
                }}
              />
            </SettingsTiles>
            <SettingsGroup label="Calls and app">
              <SettingsSwitchRow
                icon="translate"
                label="Translate calls"
                checked={translate}
                onChange={setTranslate}
              />
              <SettingsSwitchRow
                icon="captions"
                label="Show captions"
                checked={captions}
                onChange={setCaptions}
              />
              <SettingsRow icon="bell" label="Notifications" />
              <SettingsRow icon="shield" label="Privacy" />
            </SettingsGroup>
            <SettingsGroup label="Try the app">
              <SettingsRow
                icon="call-in"
                label="Demo incoming call"
                onOpen={() => {
                  go({ screen: "incoming-call" });
                }}
              />
              <SettingsRow
                icon="info"
                label="All screens and states"
                onOpen={() => {
                  go({ screen: "gallery" });
                }}
              />
            </SettingsGroup>
            <SettingsGroup label="Account">
              <SettingsRow
                icon="sign-out"
                label="Sign out"
                danger
                onOpen={() => {
                  setConfirmSignOut(true);
                }}
              />
            </SettingsGroup>
          </>
        )}
      </main>
      <TabBar
        current="settings"
        onNavigate={(tab) => {
          go({ screen: tab }, { replace: true });
        }}
      />
      {state === "saving" && <Toast message="Saved" />}
      {confirmSignOut && (
        <Sheet
          title="Sign out?"
          onClose={() => {
            setConfirmSignOut(false);
          }}
        >
          <p className={styles.sheetText}>
            You'll need your phone number and a new code to sign back in.
          </p>
          <Button
            block
            onClick={() => {
              go({ screen: "welcome" });
            }}
          >
            Sign out
          </Button>
          <Button
            block
            variant="quiet"
            onClick={() => {
              setConfirmSignOut(false);
            }}
          >
            Cancel
          </Button>
        </Sheet>
      )}
    </div>
  );
}
