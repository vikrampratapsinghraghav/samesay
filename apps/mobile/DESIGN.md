# Samesay mobile: design

"Warm chat", ported from the Capacitor app (`app/src/design/tokens.css`, `docs/design/08-app.md`). The only source of values is `src/ui/theme/tokens.ts`; features build only from `src/ui/primitives`.

## Tokens

| Group  | Values                                                                                                                                                                                            |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Colour | `page`, `sheet`, `wash`, `soft`, `line`, `ink` / `ink2` / `ink3`, `accent` (#D0361F light, #FF6A4D dark), `errorText`/`errorWash`, `warnText`/`warnWash`, `online`, call colours. Light and dark. |
| Space  | 4-pt grid: `s1` 4 … `s8` 48                                                                                                                                                                       |
| Radius | bubble 18 (tail 6), control 14, card 20, sheet 28, round                                                                                                                                          |
| Size   | tap target 44, button and input 54, avatars, icons                                                                                                                                                |
| Type   | iOS points, Dynamic Type on (max 1.8×): display 30, title 20, name 17, message 17, secondary 15, meta 13, caption 22. System font (ADR 0003).                                                     |

## Primitives

`Text`, `Icon` (Ionicons), `Button` (primary, secondary, danger, plain; busy), `IconButton`, `TextField`, `Screen` (safe area + keyboard + footer), `Avatar` (initials on a warm tint, online dot), `ListRow`, `Banner`, `Loading` / `EmptyState` / `ScreenError`, `Sheet`, `SwitchRow`, `ChoiceList`.

## Rules

- 44-pt touch targets, safe areas, VoiceOver labels on every control, haptics on key actions.
- Every screen has loading, empty, error and offline states.
- Plain words in sentence case that say what happened and what to do.
- No raw colours or font sizes outside `src/ui/theme` (checked).
