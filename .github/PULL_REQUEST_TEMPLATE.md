## What and why

<!-- One or two lines: what changes and why. -->

## Checklist

CI fails this PR unless every box is ticked and the exceptions line is filled in.

- [ ] Boundary compliance confirmed: imports only go downward, no feature imports another feature (`pnpm verify` passes)
- [ ] Reuse placement confirmed: code used by 2+ features was extracted to `domain/`, `lib/`, `data/` or `services/` in this PR
- [ ] Tests added/updated: colocated `*.test.ts` for every changed behaviour; no test skipped or weakened
- [ ] No policy exceptions without explicit note: any deviation from `backend/ARCHITECTURE.md` is listed below with the reason

<!-- Write "none", or each exception with its reason. CI fails while this line is empty. -->
Policy exceptions: 

## How it was verified

<!-- Commands run and their result, e.g. `pnpm verify` → green. -->
