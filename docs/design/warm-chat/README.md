# Warm chat: the next Samesay look

Chosen by the owner on 2026-12-01 to replace Two shores, then revised after a UI/UX and product review (v1.1). **Not built yet**: the app still uses Two shores (`DESIGN.md`, `public/design/tokens.css`). Use this folder as the reference when the rebuild starts.

**It should feel like** a friendly, familiar family messenger, because it's white and simple, has one warm red-orange, and your words appear in your language with theirs just underneath.

Mood: friendly · simple · warm.

## Start here

| File | For | What it is |
|---|---|---|
| **`SPEC.md`** | Building | The technical spec: principles, every token, icons (with the map from today's sprite), each component's markup, sizes, states and accessibility, screens and states, content rules, and the step-by-step move from Two shores. **The source of truth.** |
| **`tokens.css`** | Building | Every value, light and dark, contrast noted. Ready to replace `public/design/tokens.css` |
| **`components.css`** | Building | Reference styles for every component in `SPEC.md`, using only tokens and the app's existing class names |
| **`design-system.html`** | Looking | 16 screens at phone size plus colour, type, logo, icons, components and rules, rendered |

If `SPEC.md` and the page disagree, `SPEC.md` wins; update both together.

## Other files

| File | What it is |
|---|---|
| `brief.html` | First brief (v1.0, before the review). Kept for history; `design-system.html` wins where they differ |
| `options-font-welcome.html` | Font pairings (with a live switcher), 3 animated welcome ideas, 3 icon styles. Picked: Bricolage Grotesque, idea A, app-icon tiles |
| `icons-bubbles-fonts.html` | How Phosphor and the bubble gradient were chosen (its font section is replaced by the page above) |
| `references.html` | First scout: 9 real apps and 3 directions (not chosen) |
| `accents.html` | Accent comparison; warm red-orange was picked |
| `dribbble/` | The owner's 4 Dribbble picks. **#4 Chatbox is the base.** |

Dribbble sources (mood only, never copy):
1. [Team collaboration app](https://dribbble.com/shots/26882995-Modern-Team-Collaboration-App-UI-Chat-Tasks-Voice-Calls)
2. [Halodek](https://dribbble.com/shots/19250168-Halodek-Chat-Mobile-App)
3. [Future Messenger](https://dribbble.com/shots/18950272-Future-Messenger-App)
4. [Chatbox](https://dribbble.com/shots/20421293-Online-Chatting-Mobile-App-Design) (base)

## Decisions

- **Base**: Chatbox. Centred titles with round grey icon buttons, big avatars with a green online dot and red unread badge, the other person's avatar and name above their bubbles, voice-note waveform, big red pill buttons.
- **Accent**: one red-orange, `#D0361F` (white text 5.0:1). Red fills only mean "do this": send, primary button, your bubbles, badges, open tab.
- **Errors**: dark red text `#9A1B12` with a warning icon on a pale wash. Never a red fill. On calls the only red is End.
- **Bubbles**: yours red with a very light gradient (`#D63A23` → `#C4301A`); theirs flat `#F2F3F5`. No glow on bubbles.
- **Signature, the two-line bubble**: your language on top (17px); the original underneath (15px) labelled with its language name ("Oʻzbekcha"), never a code. Voice notes show their words written out. Same pattern for live captions on calls.
- **Language bar** above the message box: "You write · they read / English → Oʻzbekcha" with a translation switch. Works for any language pair.
- **Navigation**: one bottom bar with three labelled tabs (Chats, Calls, Settings). No top tabs.
- **Inputs**: boxed, 54px, 17px text, label above, help or error below.
- **Font**: Bricolage Grotesque (variable, optical sizes on), weights 400 / 500 / 600 / 700, bundled in `public/fonts`. Sizes follow the phone's text-size setting. Plus Jakarta Sans was dropped as too flat.
- **Welcome screen**: a CSS animation (no GIFs): a message arrives in Oʻzbekcha, turns into English, a reply goes back. Still picture when motion is off.
- **App-icon tiles**: white Fill icons on coloured gradient squares, only on welcome and feature screens.
- **Icons**: [Phosphor](https://phosphoricons.com) (MIT). Regular everywhere; Fill for the open tab; Duotone only on empty screens, setup and settings tiles. Paste the SVG paths into the existing inline sprite in `app.html` / `room.html`; no icon package.
- **Logo**: two overlapping speech bubbles (ink and red) with a one-colour wordmark.
- **Illustration**: none beyond the welcome animation. No stock art.
- **Layout**: screens are full-bleed; no floating sheets on a tinted page.

## Rules for older eyes

- Messages 17px; nothing smaller than 13px.
- Secondary greys at 4.5:1 or better.
- Every tap target 44px or more; every icon button has a spoken label.
- Every screen has loading, empty and error states.

## Dropped

- Everything from Two shores: blue/green lands, wavy coast, coral, lilac pills, Hanken Grotesk.
- Chatbox's stock illustrations, two-colour wordmark, underline inputs, duplicate top tabs and tiny pale text.
- Glossy glowing buttons and cartoon avatars (Halodek).
