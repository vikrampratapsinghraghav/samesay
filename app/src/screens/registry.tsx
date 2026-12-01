import type { ReactNode } from "react";
import { ATTACH_STATES, AttachScreen } from "./attach-screen.tsx";
import { CALL_STATES, CallScreen } from "./call-screen.tsx";
import { CALLS_STATES, CallsScreen } from "./calls-screen.tsx";
import { CHAT_STATES, ChatScreen } from "./chat-screen.tsx";
import { CHATS_STATES, ChatsScreen } from "./chats-screen.tsx";
import { NEW_CHAT_STATES, NewChatScreen } from "./new-chat-screen.tsx";
import { ENTER_CODE_STATES, EnterCodeScreen } from "./enter-code-screen.tsx";
import { INCOMING_CALL_STATES, IncomingCallScreen } from "./incoming-call-screen.tsx";
import { SETTINGS_STATES, SettingsScreen } from "./settings-screen.tsx";
import { SETUP_STATES, SetupScreen } from "./setup-screen.tsx";
import { SIGN_IN_STATES, SignInScreen } from "./sign-in-screen.tsx";
import { WELCOME_STATES, WelcomeScreen } from "./welcome-screen.tsx";

type ScreenEntry = {
  name: string;
  title: string;
  states: readonly string[];
  render: (state: string) => ReactNode;
};

/** Narrows a gallery state string to the screen's own state type. */
function pick<S extends string>(states: readonly [S, ...S[]], state: string): S {
  return states.find((s) => s === state) ?? states[0];
}

/** Every screen with its states, in the order of SPEC section 5. */
export const SCREENS: ScreenEntry[] = [
  { name: "welcome", title: "Welcome", states: WELCOME_STATES, render: () => <WelcomeScreen /> },
  {
    name: "sign-in",
    title: "Sign in",
    states: SIGN_IN_STATES,
    render: (s) => <SignInScreen state={pick(SIGN_IN_STATES, s)} />,
  },
  {
    name: "enter-code",
    title: "Enter code",
    states: ENTER_CODE_STATES,
    render: (s) => <EnterCodeScreen state={pick(ENTER_CODE_STATES, s)} />,
  },
  {
    name: "setup",
    title: "Setup",
    states: SETUP_STATES,
    render: (s) => <SetupScreen state={pick(SETUP_STATES, s)} />,
  },
  {
    name: "chats",
    title: "Chats",
    states: CHATS_STATES,
    render: (s) => <ChatsScreen state={pick(CHATS_STATES, s)} />,
  },
  {
    name: "new-chat",
    title: "New chat",
    states: NEW_CHAT_STATES,
    render: (s) => <NewChatScreen state={pick(NEW_CHAT_STATES, s)} />,
  },
  {
    name: "chat",
    title: "Chat",
    states: CHAT_STATES,
    render: (s) => <ChatScreen state={pick(CHAT_STATES, s)} />,
  },
  {
    name: "attach",
    title: "Attach sheet",
    states: ATTACH_STATES,
    render: (s) => <AttachScreen state={pick(ATTACH_STATES, s)} />,
  },
  {
    name: "calls",
    title: "Calls",
    states: CALLS_STATES,
    render: (s) => <CallsScreen state={pick(CALLS_STATES, s)} />,
  },
  {
    name: "incoming-call",
    title: "Incoming call",
    states: INCOMING_CALL_STATES,
    render: (s) => <IncomingCallScreen state={pick(INCOMING_CALL_STATES, s)} />,
  },
  {
    name: "call",
    title: "Call",
    states: CALL_STATES,
    render: (s) => <CallScreen state={pick(CALL_STATES, s)} />,
  },
  {
    name: "settings",
    title: "Settings",
    states: SETTINGS_STATES,
    render: (s) => <SettingsScreen state={pick(SETTINGS_STATES, s)} />,
  },
];
