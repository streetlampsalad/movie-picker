# TanStack and optimistic updates

Research date: 31 December 2026 (UTC). Status: recommendation, recorded in [decision 0009](../decisions/0009-data-on-the-phone.md). No app code was written.

## Recommendation

- **Use TanStack Query** to hold the server's view on each phone and to send the person's actions.
- **Do not use TanStack DB** in this version.
- **Show a person's own actions at once** by drawing pending actions on top of the last server view. Do not write guesses into the cache.
- **Wait for the server** for anything that depends on both people.

## Which TanStack libraries fit

[TanStack](https://tanstack.com/) is a family of separate libraries. Versions are from the npm registry.

| Library | Version | What it does | For this app |
| --- | --- | --- | --- |
| Query | 5.109.0 | Fetching, caching, sending changes, retries | **Use** |
| DB | 1.0.0 release candidate | A client database with live queries and optimistic changes | No, see below |
| Router | 1.172.1 | Typed page routing | Not now. The server's state picks the screen. The technical spec can revisit it for the Back button |
| Pacer | 0.25.0 | Debouncing and rate limiting | No. The one search delay is a few lines |
| Table, Form, Virtual, Start | Not checked | Data tables, forms, long lists, a full-stack framework | No. The app has no tables or large forms, its lists are short, and it already has a server |

### Query or DB

DB suits apps that hold many records on the client and filter or join them. A phone here holds one small view of one session. DB is also not yet at a stable release, and it is large. It handles plain HTTP correctly: it has a fallback for the missing `crypto.randomUUID()`.

Size of a throwaway production build, gzip, against the 180 KB budget:

| Build | JavaScript |
| --- | --- |
| React | 67 KB |
| React and Motion | 122 KB |
| Plus TanStack Query | 132 KB |
| Plus saving pending actions | 134 KB |
| Plus TanStack DB | 237 KB, over budget |

## What can be shown at once

The product spec keeps answers private until both people send a batch, so a phone can safely guess only its own side.

| Shown at once | Waits for the server |
| --- | --- |
| Yes, No, a confirmed Super Yes, undo, and the next card | Starting, joining or ending a session |
| The Super Yes button being used or returned | The batch result and the shared list |
| Genre and theme choices, added movies and their tags | A new batch of movies |
| Batch size, and "I'm ready for more" | Anything about the other person |

"Send my answers" shows "Sending" at once, and shows the waiting screen only when the server confirms it.

## What I tested

A throwaway two-file app and fake server, built with React 19.3.1 and TanStack Query 5.109.0, run in headless Chromium over a network address rather than `localhost`, where `crypto.randomUUID()` is missing.

| Situation | Setup that failed | Setup that worked |
| --- | --- | --- |
| The server sends an unrelated update while an answer is saving | Writing the guess into the cache: the answer showed, vanished, then came back | Drawing pending actions on top of the server view |
| The save succeeds but the pushed update arrives late | A reply with no data: the answer vanished briefly | The reply carries the new view |
| Yes, then undo at once, with the first request slow | Default: the undo arrived first, and the Yes was stored | One queue for the phone's actions (`scope`) |
| The app cannot be reached for half a second | Default of no retries: the answer was lost | Retrying |
| The page is reloaded while an answer is still unsent | Default saving: the answer was lost. Saving every pending action: still not sent | Saving every pending action and restarting each one on load |
| Three queued actions across a reload | | Sent in their original order |
| The phone goes offline, then online | | Held, then sent |

Two defaults are traps. Changes are not retried unless asked. And only changes paused for being offline are saved, so one that is between retries is dropped by a reload.

The library also holds retries while the page is hidden and carries on when it is visible again (read in its source, not tested).

## Not verified

- Anything on the real phones, including a locked screen or Chrome discarding a background tab.
- A server restart during a save.

## Sources

- TanStack: <https://tanstack.com/>
- Optimistic updates: <https://github.com/TanStack/query/blob/main/docs/framework/react/guides/optimistic-updates.md>
- Mutations, retries, queues and saving: <https://github.com/TanStack/query/blob/main/docs/framework/react/guides/mutations.md>
- TanStack DB: <https://github.com/TanStack/db>
