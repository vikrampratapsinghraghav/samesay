# 0006. People search by name

- Status: accepted
- Date: 2026-12-10

## Context

New chat found people only by exact username or full phone number, on purpose: no search, so
the user list can't be harvested. The native app plan (M4) asks for search by name, because
family members rarely know each other's username.

## Decision

Add `GET /api/people/search?q=`, built so it can't be used to walk the user list:

- Prefix match only (username, or any word of the name), 3–40 characters, at least one letter.
  Phone numbers are never matched, and no phone is ever returned.
- At most 10 results, no paging.
- 120 searches per person per hour (`people-search:` count), none for guests (free to create).
- You, people blocked either way, deleted, guest and placeholder (`u…`) accounts are left out
  in SQL (`search_people()`, security definer, service role only), so a block looks like nobody.
- The app waits for a pause in typing before it asks.

## Consequences

- Someone can still learn that a name exists on Samesay, 10 at a time, within the hourly cap.
  We accept that: names alone carry no phone or contact detail.
- A user whose username is `search` is still reachable: without `?q=` the path is their profile.
- Production needs migration `20261210130000_search_people.sql` before this backend deploys
  (`/api/ready` reports 503 until `schema_version()` is 3).
