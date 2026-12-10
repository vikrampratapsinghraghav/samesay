# 0003: The native app uses the iOS system font

Status: accepted (2026-12-10)

## Context
The Capacitor app bundles Bricolage Grotesque. On iOS, San Francisco gives Dynamic Type, optical sizes and the best Uzbek Latin rendering for free, and a bundled font costs launch time and licence tracking.

## Decision
Use the system font everywhere. Sizes and weights come from `TYPE` in `src/ui/theme/tokens.ts`.

## Consequences
Headings look slightly less distinctive than in the web app. Changing it later is one token change plus the font file.
