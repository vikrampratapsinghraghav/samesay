import type { ReactNode } from "react";
import { ATTACH_STATES, AttachScreen } from "./attach-screen.tsx";
import { BLOCKED_STATES, BlockedScreen } from "./blocked-screen.tsx";
import { CALL_STATES, CallScreen } from "./call-screen.tsx";
import { CALLS_STATES, CallsScreen } from "./calls-screen.tsx";
import { CHAT_STATES, ChatScreen } from "./chat-screen.tsx";
import { CHATS_STATES, ChatsScreen } from "./chats-screen.tsx";
import { NEW_CHAT_STATES, NewChatScreen } from "./new-chat-screen.tsx";
import { ENTER_CODE_STATES, EnterCodeScreen } from "./enter-code-screen.tsx";
import { INCOMING_CALL_STATES, IncomingCallScreen } from "./incoming-call-screen.tsx";
import { SETTINGS_STATES, SettingsScreen } from "./settings-screen.tsx";
import { PROFILE_STATES, ProfileScreen } from "./profile-screen.tsx";
import { SETUP_STATES, SetupScreen } from "./setup-screen.tsx";
import { SIGN_IN_STATES, SignInScreen } from "./sign-in-screen.tsx";
import { WELCOME_STATES, WelcomeScreen } from "./welcome-screen.tsx";

type ScreenEntry = {
  name: string;
  title: string;
  states: readonly string[];
  /** `state` is set only from the gallery; without it the screen loads real data. */
  render: (state: string | undefined) => ReactNode;
};

/** The gallery's state as the screen's own state type, or no prop at all (live data). */
function pick<S extends string>(states: readonly [S, ...S[]], state: string | undefined) {
  if (state === undefined) return {};
  return { state: states.find((s) => s === state) ?? states[0] };
}

/** Every screen with its states, in the order of SPEC section 5. */
export const SCREENS: ScreenEntry[] = [
  { name: "welcome", title: "Welcome", states: WELCOME_STATES, render: () => <WelcomeScreen /> },
  {
    name: "sign-in",
    title: "Sign in",
    states: SIGN_IN_STATES,
    render: (s) => <SignInScreen {...pick(SIGN_IN_STATES, s)} />,
  },
  {
    name: "enter-code",
    title: "Enter code",
    states: ENTER_CODE_STATES,
    render: (s) => <EnterCodeScreen {...pick(ENTER_CODE_STATES, s)} />,
  },
  {
    name: "profile",
    title: "Your name",
    states: PROFILE_STATES,
    render: (s) => <ProfileScreen {...pick(PROFILE_STATES, s)} />,
  },
  {
    name: "setup",
    title: "Setup",
    states: SETUP_STATES,
    render: (s) => <SetupScreen {...pick(SETUP_STATES, s)} />,
  },
  {
    name: "chats",
    title: "Chats",
    states: CHATS_STATES,
    render: (s) => <ChatsScreen {...pick(CHATS_STATES, s)} />,
  },
  {
    name: "new-chat",
    title: "New chat",
    states: NEW_CHAT_STATES,
    render: (s) => <NewChatScreen {...pick(NEW_CHAT_STATES, s)} />,
  },
  {
    name: "chat",
    title: "Chat",
    states: CHAT_STATES,
    render: (s) => <ChatScreen {...pick(CHAT_STATES, s)} />,
  },
  {
    name: "attach",
    title: "Attach sheet",
    states: ATTACH_STATES,
    render: (s) => <AttachScreen {...pick(ATTACH_STATES, s)} />,
  },
  {
    name: "calls",
    title: "Calls",
    states: CALLS_STATES,
    render: (s) => <CallsScreen {...pick(CALLS_STATES, s)} />,
  },
  {
    name: "incoming-call",
    title: "Incoming call",
    states: INCOMING_CALL_STATES,
    render: (s) => <IncomingCallScreen {...pick(INCOMING_CALL_STATES, s)} />,
  },
  {
    name: "call",
    title: "Call",
    states: CALL_STATES,
    render: (s) => <CallScreen {...pick(CALL_STATES, s)} />,
  },
  {
    name: "settings",
    title: "Settings",
    states: SETTINGS_STATES,
    render: (s) => <SettingsScreen {...pick(SETTINGS_STATES, s)} />,
  },
  {
    name: "blocked",
    title: "Blocked people",
    states: BLOCKED_STATES,
    render: (s) => <BlockedScreen {...pick(BLOCKED_STATES, s)} />,
  },
];
