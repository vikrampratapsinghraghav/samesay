# Design 10: Your account (Me, username, delete)

Status: **building** (group A). Shapes are in `docs/api/API.md`, "Me (account)".

```
app ──GET /api/me──────────▶ account ──my_profile(id)──────▶ profiles + auth.users.phone
    ──PATCH /api/me─────────▶         ──update name/lang───▶ profiles
    ──GET /api/usernames/:u─▶         ──taken? reserved?───▶ profiles
    ──PUT /api/me/username──▶         ──set_username()─────▶ profiles (row lock)
    ──DELETE /api/me────────▶         ──delete_account()───▶ messages, tokens, profile, auth user
```

## Data

| Change                              | Why                                                                                                                                                                                                                                                    |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `profiles.username_changed_at`      | When the username last changed; null = never (still the placeholder)                                                                                                                                                                                   |
| `my_profile(p_user)`                | One row: profile, phone (`auth.users.phone`, E.164), `is_guest`, `has_voice`, `username_changed_at`. Server only                                                                                                                                       |
| `set_username(p_user, p_username)`  | Locks the row. Refuses `USERNAME_INVALID` (bad shape or looks like a placeholder `u` + hex), `TOO_SOON` (changed in the last 30 days), `USERNAME_TAKEN`. Same name again changes nothing. The first change away from the placeholder is always allowed |
| `peek_rate_limit(key, max, window)` | What's left in a limit without counting: gives `chatCharactersLeft`                                                                                                                                                                                    |
| `profiles.deleted_at` (A4)          | A deleted account's profile stays as a tombstone ("Deleted account"), so the other person's chats and calls still make sense                                                                                                                           |
| `delete_account(p_user)` (A4)       | In one transaction: deletes the messages they sent and their push tokens, blanks the profile (name "Deleted account", a random `x…` username, no voice), then deletes the auth user. The profile no longer cascades from `auth.users`                  |

All functions: `security definer`, `search_path = ''`, `service_role` only.

## Rules

- Stores throw `StoreRefusal` codes; the feature writes the words: taken → 409, too soon → 429, invalid → 400.
- `usernameChangeableAt` = last change + 30 days, or null when a change is allowed now.
- `translation.callSecondsLeft` = daily call budget − translated seconds today (UTC). `chatCharactersLeft` = what's left in the chat translation window (24 h from the first translated message). Never below 0.
- Usernames: lowercase `[a-z0-9_]{3,30}`; the app's input is lowercased first. Your own name counts as available.
- Logs: "username changed" and "account deleted" with the user id only.

## Delete (A4)

`DELETE /api/me { confirm: "DELETE" }` → 204, anything else → 400. Removes the messages you sent, push tokens and the Supabase auth user (so the phone number is free to sign up again, as a new person). The profile row stays blanked: chats and call history show "Deleted account", nobody can find it by username, and messaging or calling it is refused (group B's contact check). The cloned voice (A3) is deleted at ElevenLabs once voice cloning exists.
