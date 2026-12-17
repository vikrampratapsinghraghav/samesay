# Hand-off: set up the Warm chat design system in samesay-app

**Repo:** `/Users/adcbusername/Documents/Code/samesay-app` (pnpm workspace). Work in `app/` (React 19 + Vite + TypeScript, Capacitor 8). Branch off `feat/app-base` into a new branch, e.g. `feat/design-system`.

**Goal:** add the approved Warm chat design system (tokens, font, icons, UI components), then build the screens with it. Behaviour and backend calls are out of scope for this task: build screens with mock data, wire data later.

## Source of truth (read first)

Design files live in the old repo, `/Users/adcbusername/Documents/Code/samesay/voice-bridge/docs/design/warm-chat/`:

| File | Use |
|---|---|
| `SPEC.md` | **The rules.** Tokens, font, icons, each component's markup, sizes, states, accessibility, screen states, content. If anything disagrees, SPEC wins. |
| `tokens.css` | Every value (light and dark). Copy as-is. |
| `components.css` | Reference CSS for every component, tokens only. Split it into CSS Modules. |
| `design-system.html` | 17 screens + components rendered. Open in a browser and match it. |
| `README.md` | Decisions in short. |

Copy the whole folder into `samesay-app/docs/design/warm-chat/` in the first commit so the design lives with the app.

## Decisions already made (don't reopen)

- Base look: Chatbox-style messenger. White, one red-orange accent `#D0361F`, near-black ink.
- Font: **Bricolage Grotesque** (variable, `font-optical-sizing: auto`), 400/500/600/700, self-hosted, must render ʻ (U+02BB).
- Icons: **Phosphor**. Regular everywhere, Fill for the open tab, Duotone on empty/setup/settings tiles, Fill on app-icon tiles (welcome only). In React use `@phosphor-icons/react` pinned to the exact latest version (this replaces the "inline sprite" note in SPEC 3.1; update SPEC to say so).
- Signature: two-line bubble. Reader's language on top (17px), original under it (15px) labelled with the language **name**, never a code.
- Errors: dark red text + icon on a pale wash, never a red fill. Only End/Decline call is a red fill.
- One bottom tab bar (Chats, Calls, Settings), no top tabs. Boxed inputs, 54px.
- Welcome: CSS-only animated live-translation demo (SPEC 4.20), still picture with reduced motion. No GIFs.
- Minimum text 13px, tap targets 44px, contrast 4.5:1, text grows with phone settings.

## Steps (small commits, `pnpm verify` green each time)

1. **Docs:** copy `warm-chat/` into `docs/design/`. Update `docs/design/08-app.md`: design files go in `app/src/design/` (not `src/lib/`), components in `app/src/components/ui/`.
2. **Foundations** in `app/src/design/`:
   - `tokens.css` (copy), `fonts.css` (`@font-face`, latin + latin-ext woff2 in `app/public/fonts/`, plus the OFL licence file), `base.css` (reset, body font, focus ring, safe areas, `100dvh`; replaces `src/index.css`).
   - Import order in `main.tsx`: fonts → tokens → base.
3. **Icons:** `app/src/design/icon.tsx`, a thin `<Icon name weight size label?>` wrapper over Phosphor (decorative = `aria-hidden`). Test it.
4. **UI components** in `app/src/components/ui/`, each `name.tsx` + `name.module.css` + `name.test.tsx`, styles only from tokens:
   - Basics: Button (primary/secondary/quiet, loading, disabled), IconButton, SendButton, Avatar (+online), Badge, DateChip, Spinner, Skeleton
   - Forms: Field, Input, PhoneInput, CodeInput (6 boxes, paste fills), Switch (`role="switch"`)
   - Layout: Header, ChatHeader, TabBar (`aria-current`), Sheet + Scrim, Alert, OfflineBar, Toast, EmptyState
   - Chat: ChatRow, CallRow, Bubble (theirs/mine, pending, translating, failed + Try again, voice note with transcript, photo), LanguageBar, Composer
   - Calls and welcome: CallControls, Caption, AppTile, HeroDemo
   - Add a dev-only `/design` route that shows every component in light and dark (a living copy of `design-system.html`).
5. **Screens** in `app/src/screens/` with mock data, in this order: welcome, sign-in, enter-code, setup, chats (+ empty, loading), new-chat, chat (+ offline, translating, not sent), attach sheet, calls, incoming-call, call (video + voice), settings. Each screen needs its loading, empty and error states from SPEC section 5.

## Done means

- `pnpm verify` passes (lint 0 warnings, format, typecheck, tests, build).
- No hex colours, px font sizes, font names or shadows outside `app/src/design/tokens.css` (grep before each commit).
- Every screen screenshotted at **375px wide in light and dark** and compared with `design-system.html`; fix anything that doesn't match.
- Reduced motion checked on the welcome screen and calls.
- Ask the owner before changing any design decision above. Keep replies to the owner short and plain.
