# Warm chat design system: technical spec

Version 1.1 · status: **approved direction, not built**. The visual reference is `design-system.html`. If this spec and the page disagree, this spec wins. Update both together.

Files:
- `tokens.css`: every value (light and dark). It is the only source of colours, sizes, fonts and shadows.
- `components.css`: reference styles for every component below, using only tokens.
- `design-system.html`: screens and components rendered, for looking.

---

## 1. Principles

1. **Your language first.** Every message, caption and notification puts the reader's language on top. The original sits underneath, smaller and labelled.
2. **One accent, one meaning.** A red-orange fill means "do this" (send, primary action, your own message, unread). Nothing else is filled red, except End call.
3. **Readable for grandparents.** 17px messages, 13px minimum anywhere, contrast 4.5:1 for text, 44px tap targets, text grows with the phone setting.
4. **Plain and familiar.** White screens, a bottom tab bar, centred titles. No decoration that doesn't carry meaning.
5. **Never colour alone.** Every state (error, offline, missed, sending) has an icon and words.

---

## 2. Tokens

Use tokens through `var(--name)`. Never write a hex value, pixel size, font name or shadow in component or screen CSS. Full values and contrast ratios: `tokens.css`.

### 2.1 Colour

| Token | Light | Dark | Use |
|---|---|---|---|
| `--page` | `#FFFFFF` | `#121214` | Screen background |
| `--sheet` | `#FFFFFF` | `#1C1C1F` | Sheets, cards, settings groups |
| `--wash` | `#F7F7F8` | `#121214` | Chat background, settings background |
| `--soft` | `#F2F3F5` | `#2A2A2E` | Their bubble, search, round icon buttons, language bar |
| `--line` | `#E6E7EB` | `#2C2C31` | Dividers, input borders |
| `--ink` | `#16171A` | `#F2F2F3` | Main text, icons |
| `--ink-2` | `#4F535C` | `#B4B6BC` | Secondary text, original line, times |
| `--ink-3` | `#63676F` | `#9497A0` | Placeholders, inactive tabs |
| `--accent` | `#D0361F` | `#FF6A4D` | Primary button, send, badges, open tab, switch on |
| `--accent-top` / `--accent-bottom` | `#D63A23` / `#C4301A` | `#FF7859` / `#F2583B` | Your bubble gradient |
| `--accent-press` | `#B42D18` | `#FF8467` | Pressed state, red text on `--accent-soft`, ghost buttons |
| `--accent-soft` | `#FCEBE7` | `#3A1712` | Secondary button, duotone tiles, call-back buttons |
| `--on-accent` | `#FFFFFF` | `#1A0A06` | Text and icons on accent |
| `--error-text` / `--error-wash` | `#9A1B12` / `#FDECEA` | `#FFB4A6` / `#3A1712` | Errors, missed calls, not sent |
| `--warn-text` / `--warn-wash` | `#6B4A00` / `#FFF4DB` | `#F5D88A` / `#33290F` | Offline, reconnecting |
| `--online` | `#22A45D` | same | Online dot, Accept call |
| `--end-call` | `#D92D20` | same | End and Decline call only |
| `--call-bg`, `--call-control`, `--caption-bg` | dark always | same | Call screens |

Rules:
- One primary (`--accent` fill) per screen.
- Errors never use a red fill. They use `--error-text` on `--error-wash` with `warning-circle`.
- Call screens are always dark, in both themes.

### 2.2 Type

Font: **Bricolage Grotesque** (OFL), one variable family with a weight axis (use 400 / 500 / 600 / 700) and an optical-size axis (12–96). Set `font-optical-sizing: auto` on `body` so small text gets the calm text shapes and titles the expressive ones. Self-host in `public/fonts` as latin and latin-ext variable woff2 files with `font-display: swap`, the same way Hanken Grotesk is loaded today. The latin subset must include U+02BB (ʻ) for Oʻzbekcha (checked: it renders correctly). Chosen over Plus Jakarta Sans, which the owner found too flat.

| Token | Value | Use |
|---|---|---|
| `--text-display` | 700 30/1.15 | Welcome title only |
| `--text-title` | 600 20/1.25 | Screen titles |
| `--text-name` | 600 17/1.3 | Names in lists and headers, row titles |
| `--text-message` | 400 17/1.45 | Messages, body text, inputs |
| `--text-original` | 400 15/1.4 | Original line under a message |
| `--text-secondary` | 400 15/1.35 | Previews, help text |
| `--text-meta` | 500 13/1.3 | Times, language labels, tab labels: **the minimum size** |
| `--text-caption` | 600 22/1.3 | Live captions on calls |

- Inputs are 17px (iPhone Safari zooms below 16px).
- Text scales with the phone's text-size setting. Set the root size from the system (`-apple-system-body` / `font: -apple-system-body` on iOS, `rem` units elsewhere) and let layouts grow; never fix heights on text containers.
- Numbers in times and counts use `font-variant-numeric: tabular-nums`.
- Sentence case everywhere. No all-caps labels.

### 2.3 Space, shape, size

| Token | Value | Use |
|---|---|---|
| `--s1`…`--s8` | 4, 8, 12, 16, 20, 24, 32, 48 | All spacing |
| `--radius-bubble` / `--radius-bubble-tail` | 18 / 6 | Bubbles (tail corner is the top corner on the sender's side) |
| `--radius-control` | 14 | Buttons, inputs, language bar, alerts |
| `--radius-card` | 20 | Cards, settings groups, tiles |
| `--radius-sheet` | 28 | Bottom sheets (top corners) |
| `--radius-round` | 999 | Avatars, round buttons, chips, badges |
| `--tap` | 44 | Minimum tap target |
| `--button-height` / `--input-height` | 54 | Buttons and inputs |
| `--icon-button` / `--send-button` / `--call-button` | 44 / 48 / 64 | Round buttons |
| `--avatar-list` / `--avatar-chat` | 52 / 36 | Avatars |
| `--icon` | 24 | Standard icon |

Layout:
- Screen side padding `--s4` (lists, chat) or `--s5` (forms).
- Respect safe areas: `padding-top: env(safe-area-inset-top)` on headers, `padding-bottom: max(var(--s4), env(safe-area-inset-bottom))` on the tab bar and composer.
- Use `100dvh` for full-height screens.
- Screens are full-bleed. No floating cards on a tinted page.

### 2.4 Depth and motion

- `--glow-accent`: only under the primary button and the send button. Never under bubbles.
- `--shadow-sheet`: bottom sheets. `--shadow-float`: floating toasts.
- Dark mode has no shadows; separation comes from surface colours.
- `--dur` 200ms with `--ease`, only in answer to a tap (press, open sheet, switch). Nothing moves on its own except the speaking ring on voice calls and the recording dot.
- `prefers-reduced-motion: reduce` sets `--dur: 0ms` and stops the speaking ring.

---

## 3. Icons

Library: **Phosphor** v2 (MIT), https://phosphoricons.com. Weights: Regular, Fill, Duotone.

### 3.1 How icons are built

- The app (React) uses **`@phosphor-icons/react`**, pinned to an exact version, through one wrapper: `app/src/design/icon.tsx`. This replaces the inline `<svg><symbol>` sprite of the old app.
- Use `<Icon name="phone" weight="regular" size={24} />`. `name` is the id from 3.4 without the `i-` prefix (`back`, `phone`, `missed`…).
- Icons draw in `currentColor`. Decorative icons get `aria-hidden="true"` automatically; the button around them carries the label (`aria-label="Voice call"`). Pass `label` only when the icon stands alone and means something.
- Never import from `@phosphor-icons/react` outside `icon.tsx`. No icon font, no emoji.

### 3.2 Weights

| Weight | Where | `weight` prop |
|---|---|---|
| Regular | Everywhere by default | `regular` (default) |
| Fill | The open tab in the tab bar only | `fill` |
| Duotone | Empty states, setup, settings tiles, attach sheet tiles, on an `--accent-soft` square | `duotone` |
| Fill on app-icon tiles | Welcome and feature screens only (section 4.20) | `fill` |

### 3.3 Sizes

16 inline with text · 20 in small buttons · 24 standard · 26 tab bar and call controls · 30 incoming call. The tap area is always at least 44px, whatever the icon size.

### 3.4 Map from today's sprite to Phosphor

| Existing id | Phosphor icon |
|---|---|
| `i-back` | arrow-left |
| `i-bridge` | translate (or the new logo mark where it stands for the brand) |
| `i-call-in` | phone-incoming |
| `i-call-out` | phone-outgoing |
| `i-chat` | chat-circle-dots |
| `i-check` | check |
| `i-checks` | checks |
| `i-compose` | pencil-simple |
| `i-down` | caret-down |
| `i-end` | phone-disconnect |
| `i-expand` | arrows-out-simple |
| `i-flip` | camera-rotate |
| `i-info` | info |
| `i-link` | link |
| `i-lock` | lock-simple |
| `i-mic` / `i-mic-off` | microphone / microphone-slash |
| `i-minimize` | arrows-in-simple |
| `i-more` | dots-three |
| `i-people` | users |
| `i-person-plus` | user-plus |
| `i-phone` / `i-phone-plus` | phone / phone-plus |
| `i-pip` | picture-in-picture |
| `i-plus` | plus |
| `i-search` | magnifying-glass |
| `i-send` | arrow-up |
| `i-settings` | gear |
| `i-translate` | translate |
| `i-video` / `i-video-off` | video-camera / video-camera-slash |
| `i-volume` | speaker-high |
| `i-x` | x |

New ids to add: `i-missed` (phone-x), `i-attach` (paperclip), `i-camera` (camera), `i-image` (image), `i-play` / `i-pause`, `i-warning` (warning-circle), `i-offline` (wifi-slash), `i-retry` (arrow-clockwise), `i-globe` (globe-simple), `i-voice` (waveform), `i-captions` (closed-captioning), `i-bell` (bell), `i-shield` (shield-check), `i-sign-out` (sign-out), `i-next` (caret-right), `i-contact` (address-book). Fill: `i-chat-fill`, `i-phone-fill`, `i-settings-fill`. Duotone: `i-chat-duo`, `i-translate-duo`, `i-voice-duo`.

---

## 4. Components

Class names follow the app's existing markup where it exists (`.btn`, `.bubble`, `.field`, `.icon-btn`, `.avatar`, `.sheet`, `.langs`…), so the rebuild restyles rather than rewrites. Styles: `components.css`.

### 4.1 Button `.btn`

| Variant | Class | Look |
|---|---|---|
| Primary | `.btn.primary` | `--accent` fill, `--on-accent` text, `--glow-accent` |
| Secondary | `.btn.secondary` | `--accent-soft` fill, `--accent-press` text |
| Ghost | `.btn.quiet` | No fill, `--accent-press` text |
| Full width | `+ .block` | 100% width |

- Height `--button-height`, radius `--radius-control`, text 600 17px, icon 20px with `--s2` gap.
- States: pressed (`--accent-press`, scale .98), disabled (`--soft` fill, `--ink-3` text, no glow; `disabled` attribute), loading (`.loading`: spinner + verb in -ing, e.g. "Sending…", still disabled).
- One primary per screen. Labels say what happens ("Send code", "Start call"), never "Submit" or "OK".

### 4.2 Icon button `.icon-btn`

- 44px circle, `--soft` fill, 22px icon in `--ink`. In the chat header it has no fill.
- `.icon-btn.accent-soft`: `--accent-soft` fill, `--accent-press` icon (call-back buttons in Calls).
- Always has `aria-label`.

### 4.3 Send / record button `.send`

- 48px circle, `--accent` fill, `--on-accent` icon, `--glow-accent`.
- Shows `i-mic` when the input is empty, `i-send` when there is text. Swap with no animation beyond a 200ms cross-fade.

### 4.4 Inputs `.field`

```html
<div class="field">
  <label class="lbl" for="name">Your name</label>
  <input class="input" id="name">
  <p class="hint">We'll show this to your family.</p>
</div>
```
- `.input`: height 54px, radius 14, `--page` fill, 1.5px `--line` border, 17px text, `--ink-3` placeholder.
- Focus: 2px `--accent` border. Error: 2px `--error-text` border, and `.form-msg.err` below with `i-warning` (role="alert").
- Phone input: country button (code + caret) on the left, divider, number on the right, inside one box.
- Code input: six 58px boxes, digits 700 24px, current box has the focus border. Paste fills all six.
- Search `.input.search`: `--soft` fill, no border, magnifying-glass icon.

### 4.5 Header `.top`

- List screens: three columns (left action, centred title `--text-title`, right action), round `.icon-btn` actions.
- Chat header `.chat-head`: back, 36px avatar with online dot, name (`--text-name`) and status line (`--text-meta`: "online", "last seen 09:12", "Reads Oʻzbekcha"), voice and video buttons. 1px `--line` bottom border.

### 4.6 Tab bar `.tabbar`

- Three tabs, always with labels: Chats, Calls, Settings.
- Inactive: Regular icon 26px and label in `--ink-3`. Active: Fill icon and label in `--accent`, `aria-current="page"`.
- 1px `--line` top border, `--page` background, safe-area bottom padding.
- No other navigation on the same screen (no top tabs).

### 4.7 Avatar `.avatar`

- Sizes: `.sm` 36 (chat header, bubble author), default 52 (lists), `.lg` 60 (settings), call 120.
- Photo when the person has one; otherwise first letter, 700, on a warm tint picked from the name (fixed list of 8 tints).
- Online: `.online` dot, 14px `--online` with a 2.5px ring in `--page`.

### 4.8 Chat row `.row` (lists)

- 72px min height, avatar, name (`--text-name`, one line, ellipsis), preview (`--text-secondary`, `--ink-2`, one line), time (`--text-meta`) and badge on the right.
- Unread: time in `--accent-press` 700, badge `.ct-count` (24px pill, `--accent`, 700 13px, "99+" max).
- Own last message: preview starts with "You:" in `--ink`.
- Failed: preview replaced by `i-warning` + "Not sent" in `--error-text`.
- Voice message preview: "Voice message, 0:16". Photo: "Photo".
- 1px `--line` between rows (not after the last).

### 4.9 Call row (Calls list)

- Same as chat row, the preview is direction icon + text: "Incoming · 24 min", "Outgoing · 8 min", "No answer".
- Missed: name and preview in `--error-text`, `i-missed` icon. No red fill.
- Right side: `.icon-btn.accent-soft` to call back (phone or video, matching the last call).

### 4.10 Bubble `.bubble` (the signature)

```html
<div class="bubble me first">
  <div class="main-text">Yes, after dinner. Around eight?</div>
  <div class="alt"><span class="alt-lang">Oʻzbekcha</span>Ha, kechki ovqatdan keyin. Soat sakkizlarda?</div>
</div>
<div class="meta">09:26 <svg class="i read"><use href="#i-checks"/></svg></div>
```
- **`.main-text`**: always the reader's language, `--text-message`.
- **`.alt`**: the other language, `--text-original`, above it a 1px divider (`--line`, or white 35% in your bubble) and the language **name** (`.alt-lang`, 600 13px). Never a code like UZ/EN. For your own messages `.alt` shows what they read; for theirs it shows what they wrote.
- Tap a bubble to hide or show `.alt` (remember per chat).
- **Theirs**: `--soft`, `--ink`, tail top-left (radius 6). Author avatar and name above the first bubble in a group chat only.
- **Yours** `.me`: `linear-gradient(180deg, var(--accent-top), var(--accent-bottom))`, `--on-accent` text (also `.alt`, full opacity), tail top-right. No shadow.
- Max width 84%. Gap 10px between bubbles, 18px between groups.
- `.meta` (time, ticks) sits **under** the bubble in `--text-meta` `--ink-2`; ticks in `--accent-press`: one `i-check` = sent, `i-checks` = read.
- States:
  - `.pending`: one grey tick, no other change.
  - `.translating`: original shown in `.alt`, two skeleton lines in place of `.main-text`, `i-translate` + "Translating…" (`--text-meta`).
  - `.failed`: bubble keeps its colour with a 2px inner white ring; under it `i-warning` "Not sent" and a "Try again" chip (`--error-wash`, `--error-text`, `i-retry`).
- **Voice note**: play button (32px `--page` circle, accent icon), waveform in `--accent` (played part solid, rest 35%), duration. The transcript in the reader's language is always shown under it, then `.alt` with the original.
- **Photo**: image on top (radius 12, full bubble width), optional caption as `.main-text` + `.alt`.
- Date chip `.chip`: centred, `--page` fill, 1px `--line`, 600 13px, "Today", "Yesterday", "12 Nov".

### 4.11 Language bar `.langs`

```html
<div class="langs">
  <button class="langs-pick">
    <span class="lbl">You write · they read</span>
    <b>English → Oʻzbekcha</b>
  </button>
  <button class="switch on" role="switch" aria-checked="true" aria-label="Translate">…</button>
</div>
```
- Sits directly above the composer, `--soft`, radius 14, 8px/14px padding.
- Tap the text to open the language sheet; the switch turns translation off.
- Off: label "Translation is off", text "You both see the original", switch grey.
- Language names are written in their own language (English, Oʻzbekcha, Русский). Works for any pair; never assume UZ/EN.

### 4.12 Composer `.composer`

- Round `.icon-btn` (plus) to open the attach sheet, input pill (48px, `--soft`, radius 24, placeholder "Write in English" using the writer's language), `.send`.
- Grows to 5 lines, then scrolls. Safe-area bottom padding.

### 4.13 Alerts `.alert`, banners, toasts

| Kind | Class | Colours | Icon |
|---|---|---|---|
| Error | `.alert.err` | `--error-text` on `--error-wash` | warning-circle |
| Offline / reconnecting | `.offline-bar` (full width under the header) | `--warn-text` on `--warn-wash` | wifi-slash |
| Info | `.alert.info` | `--ink` on `--soft` | info |
| Toast | `.toast` | white on `--ink`, pill, bottom centre, 3s | check |

- Text says what happened and what to do: "No internet. Messages will send when you're back online."
- Errors: `role="alert"`. Offline and toasts: `aria-live="polite"`.

### 4.14 Switch `.switch`

- 50×30, knob 24 white. Off `#C9CBD1` (`--line` in dark), on `--accent`.
- Always next to a visible text label; the whole row is the tap target.

### 4.15 Settings `.section`, `.srow`, `.tile`

- Background `--wash`. Profile card (60px avatar, name, phone, caret) on `--sheet`, radius 20.
- Tiles (2 per row): duotone icon, title (600), value (`--ink-2`), for My language and My voice.
- Group card: `--sheet`, radius 20, rows 56px, 22px Regular icon, label, then caret / switch / value. Dividers `--line`.
- Sign out: its own group, `--error-text` text and icon. Ask to confirm in a sheet.

### 4.16 Bottom sheet `.sheet`

- `--sheet`, top radius 28, `--shadow-sheet`, grab handle 40×5 `--line`, title `--text-name`.
- Scrim `.scrim`: `rgba(22,23,26,.35)`. Close by tapping the scrim, dragging down, or Cancel.
- Attach sheet: 4 tiles (Photo, Camera, File, Contact), duotone on `--accent-soft`, labels 600 14px, then a quiet Cancel button.
- Typing in a sheet moves it to the top of the screen (keeps today's iOS fix).

### 4.17 Empty state `.empty-list`

- Centred: 84px duotone tile, title (`--text-name`), one sentence (`--text-secondary`), one primary button that solves it ("Invite someone").

### 4.18 Loading `.skeleton-row`, `.spinner`

- Lists and chats: skeleton rows (avatar circle + two bars in `--soft`), no spinners. A shimmer is allowed only without reduced motion.
- Buttons: inline spinner (18px, 2.5px ring in `--on-accent` 40%, top in `--on-accent`).
- Never a blank screen: show the layout shape at once.

### 4.19 Call screens

- Background `--call-bg` (radial warm glow behind the avatar), all text white.
- **Incoming**: 120px avatar, name 700 28px, "Video call · speaks Oʻzbekcha", pill "You'll hear English" (`i-translate`). Decline (72px `--end-call`, phone-disconnect) and Accept (72px `--online`, phone or video-camera), each with a text label under it.
- **In call**: name and timer at the top. Controls in a frosted bar (`rgba(255,255,255,.1)`, `backdrop-filter: blur(14px)`, radius 40): mute, camera, captions, flip, end. 60px circles on `--call-control`; active = white circle with dark icon; End = `--end-call`.
- **Captions** `.cap`: `--caption-bg` + blur, radius 20, speaker name (600 13px), the reader's language in `--text-caption`, the original under it 15px at 85% opacity. Max 2 lines each, newest replaces oldest.
- **Video**: remote video full-bleed, own video in a 92×132 picture-in-picture (radius 18, 2px white 60% border), draggable to corners.
- **Voice**: avatar with a soft speaking ring while the other person talks (off with reduced motion), status "04:31 · translating".
- Reconnecting: `.offline-bar` style banner at the top: "Reconnecting…".

### 4.20 Welcome screen `.welcome`

The first screen people see. It shows what Samesay does in about 5 seconds, without words.

- **Hero animation `.hero-demo`** (8s loop, CSS only, no GIF or video):
  1. Their avatar and a white bubble with typing dots (0–1.2s).
  2. The bubble shows the original, "Salom! Qalaysiz?" (1.2–3s).
  3. It blurs into the reader's language, "Hi! How are you?", with `i-translate` + "Translated from Oʻzbekcha" in `--accent` (3.3–7.5s).
  4. Your red reply rises in: "I'm great, thank you!" with "Sent as Oʻzbekcha" (4.6–7.5s).
  5. Fade and repeat.
- Use the visitor's language for the translated line and the other language for the original (e.g. a Russian speaker sees "Привет! Как дела?").
- Reduced motion: no loop; show the final state (translated bubble and reply) as a still picture.
- Below it: logo above the hero, display title "Talk in your language. They hear theirs.", one secondary line, then the primary "Get started" and quiet "I have an account".
- Height: the hero is 300px; on short phones (< 700px tall) it scales to 220px so the buttons stay on screen without scrolling.

**App-icon tiles `.app-tile`** (welcome, "what you can do" and feature screens only, never inside chats or lists):
- 58px squares, radius 16, white Fill icon 28px, a 145° gradient and a soft coloured shadow with a 1px light inner top edge.
- One colour per feature, fixed: Chat red (`#FF7A55` → `#D0361F`), Call green (`#3FC57E` → `#1E8F52`), Your voice indigo (`#7C8BFF` → `#4A55D6`), Translate amber (`#FFB547` → `#E58A00`). These four gradients are the only extra colours in the system and live as tokens (`--tile-chat`, `--tile-call`, `--tile-voice`, `--tile-translate`).
- Label under each tile, 600 14px `--ink`.

---

## 5. Screens and states

Every screen has a loading, empty (if it lists anything) and error state. Reference renders are in `design-system.html`.

| Screen | Key parts | States to build |
|---|---|---|
| Welcome | Logo, hero animation (4.20), display title, Get started, I have an account | Reduced motion (still), short phone |
| Sign in | Phone field, Send code, Continue as a guest | Sending, invalid number, no network |
| Enter code | Back, title, number shown, 6 boxes, Continue, resend timer | Wrong code, expired, sending |
| Setup | Language select, voice card (script, recording dot, waveform), Stop / Skip | Recording, saved, mic denied |
| Chats | Header (search, new chat), rows, tab bar | Loading, empty, offline, failed preview |
| New chat | Close, search, Invite row, "On Samesay" list with languages | No results, invite link copied |
| Chat | Chat header, bubbles, language bar, composer | Loading history, empty ("Say hello"), offline, translating, not sent |
| Attach sheet | 4 tiles, Cancel | Permission denied |
| Calls | Header, call rows, tab bar | Loading, empty ("No calls yet") |
| Incoming call | Avatar, caller language, Decline / Accept | Missed (becomes a call row) |
| Video call | Remote video, PiP, captions, controls | Camera off, reconnecting, translation off |
| Voice call | Avatar ring, captions, controls | Reconnecting, ended |
| Settings | Profile card, tiles, groups, Sign out | Saving, error |

Dark mode: all screens follow `prefers-color-scheme` through the dark token set. Check every new screen in both.

---

## 6. Content

- Plain words, sentence case, say what happens: "Send code", "Start call", "Invite someone".
- Errors: what happened + what to do. No codes, no blame.
- Language names in their own language. Dates: "Today", "Yesterday", then "12 Nov".
- The product name is "Samesay" in text; the wordmark is lowercase "samesay".

## 7. Accessibility checklist

- [ ] Text contrast 4.5:1 (large text and icons 3:1), in light and dark.
- [ ] Nothing under 13px; messages 17px; layout survives 200% text size.
- [ ] Tap targets 44px; 8px between adjacent targets.
- [ ] Every icon-only button has `aria-label`; decorative SVGs `aria-hidden="true"`.
- [ ] Open tab has `aria-current="page"`; switches use `role="switch"` + `aria-checked`.
- [ ] Errors `role="alert"`; offline, toasts and new messages `aria-live="polite"`.
- [ ] Focus visible (2px `--accent` outline, 2px offset) on every control.
- [ ] Reduced motion stops the speaking ring, shimmer and transitions.
- [ ] Captions on by default for calls.

## 8. Moving the app to Warm chat

1. Replace `public/design/tokens.css` with `tokens.css` from here; map old tokens as below, then delete the unused ones.
2. Add Bricolage Grotesque to `public/fonts` (with its OFL licence file) and `@font-face` rules; remove Hanken Grotesk.
3. Swap the icon sprite paths (section 3.4), change `.i` to fill, add the new ids.
4. Restyle components from `components.css`, screen by screen: sign in → chats → chat → calls → settings → room.
5. Add the missing pieces: language bar, translating / not sent states, voice-note transcript, call captions styling, empty states.
6. Update `DESIGN.md` from the built result, and screenshot every screen at 375px in light and dark.

Old → new tokens:

| Two shores | Warm chat |
|---|---|
| `--paper` | `--page` |
| `--paper-2` | `--wash` |
| `--their` | `--soft` |
| `--mine` | `--accent-top` / `--accent-bottom` (gradient) |
| `--on-mine`, `--on-mine-2` | `--on-accent` |
| `--accent`, `--coral` | `--accent` |
| `--accent-text` | `--accent-press` |
| `--danger` | `--error-text` |
| `--danger-fill` | `--end-call` |
| `--night`, `--night-2` | `--call-bg` |
| `--glass` | `--call-control` |
| `--sans` | `--font` |
| `--fast`, `--spring` | `--dur`, `--ease` |
| `--r-*` | `--radius-*` |
| `--t-*` | `--text-*` |
| `--sun`, `--live*`, `--lilac`, `--land-*`, `--en`, `--uz`, `--serif`, `--display` | remove |
