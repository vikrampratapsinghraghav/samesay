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
import { useDeleteAccount, useFeatures, useMe } from "../api/hooks/me.ts";
import { useVoice } from "../api/hooks/voice.ts";
import { useSignOut } from "../api/hooks/devices.ts";
import { useServices } from "../api/provider.tsx";
import { languageName } from "../lib/languages.ts";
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

const VOICE_WORDS = {
  ready: "Recorded",
  processing: "Being made…",
  failed: "Didn't work, record again",
  none: "Standard voice",
} as const;

/** Profile, language and voice tiles, call and app settings, Sign out (SPEC 4.15). */
export function SettingsScreen({ state }: { state?: SettingsState }) {
  const { go } = useNav();
  const { mock, mode } = useServices();
  const signOut = useSignOut();
  const me = useMe();
  const voiceOn = useFeatures().data?.voiceCloning !== false;
  const voice = useVoice();
  // Gallery states are fixed looks; otherwise the profile comes from the API.
  const live = !state;
  const loading = state === "loading" || (live && me.isPending);
  const failed = state === "error" || (live && me.isError);
  const profile =
    live && me.data
      ? {
          name: me.data.name,
          // The username is how family finds you; guests have no phone number.
          handle: [`@${me.data.username}`, me.data.phone].filter(Boolean).join(" · "),
          language: languageName(me.data.lang),
          voice: VOICE_WORDS[voice.data?.status ?? "none"],
        }
      : live
        ? null // Couldn't load yours: show the error, never the sample profile.
        : {
            name: "Vikram",
            handle: "@vikram · +971 50 123 4567",
            language: "English",
            voice: "Recorded",
          };
  const [translate, setTranslate] = useState(true);
  const [captions, setCaptions] = useState(true);
  const [confirmSignOut, setConfirmSignOut] = useState(state === "sign-out");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const deleteAccount = useDeleteAccount();
  return (
    <div className={styles.screen}>
      <Header title="Settings" />
      <main className={styles.body}>
        {loading ? (
          <SettingsLoading />
        ) : (
          <>
            {failed && (
              <Alert kind="error">
                {live
                  ? "Couldn't load your settings. Check your connection and try again."
                  : "Couldn't save your settings. Check your connection and try again."}
              </Alert>
            )}
            {profile && (
              <>
                <ProfileCard
                  name={profile.name}
                  phone={profile.handle}
                  onOpen={() => {
                    go({ screen: "profile", params: { from: "settings" } });
                  }}
                />
                <SettingsTiles>
                  <SettingsTile icon="translate" title="My language" value={profile.language} />
                  {(!live || voiceOn) && (
                    <SettingsTile
                      icon="voice"
                      title="My voice"
                      value={profile.voice}
                      onOpen={() => {
                        go({ screen: "setup" });
                      }}
                    />
                  )}
                </SettingsTiles>
              </>
            )}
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
              <SettingsRow
                icon="block"
                label="Blocked people"
                onOpen={() => {
                  go({ screen: "blocked" });
                }}
              />
            </SettingsGroup>
            <SettingsGroup label="Try the app">
              <SettingsRow
                icon="call-in"
                label="Demo incoming call"
                onOpen={() => {
                  // Mock mode: ring for real, so the incoming-call listener opens the screen.
                  if (live && mode === "mock") mock.simulateIncomingCall();
                  else go({ screen: "incoming-call", state: "video" });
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
              <SettingsRow
                icon="x"
                label="Delete account"
                danger
                onOpen={() => {
                  deleteAccount.reset();
                  setConfirmDelete(true);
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
              signOut.mutate(undefined, {
                onSettled: () => {
                  go({ screen: "welcome" });
                },
              });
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
      {confirmDelete && (
        <Sheet
          title="Delete your account?"
          onClose={() => {
            setConfirmDelete(false);
          }}
        >
          <p className={styles.sheetText}>
            This removes your messages, your recorded voice and your sign-in. People you chatted
            with will see "Deleted account". It can't be undone.
          </p>
          {deleteAccount.isError && <Alert kind="error">{deleteAccount.error.message}</Alert>}
          <Button
            block
            loading={deleteAccount.isPending && "Deleting"}
            onClick={() => {
              deleteAccount.mutate(undefined, {
                onSuccess: () => {
                  signOut.mutate(undefined, {
                    onSettled: () => {
                      go({ screen: "welcome" });
                    },
                  });
                },
              });
            }}
          >
            Delete for good
          </Button>
          <Button
            block
            variant="quiet"
            onClick={() => {
              setConfirmDelete(false);
            }}
          >
            Cancel
          </Button>
        </Sheet>
      )}
    </div>
  );
}
