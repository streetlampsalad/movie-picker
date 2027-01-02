# Technical spec

How Movie Picker is built, for task S3 of the build plan.

The [product spec](product-spec.md) and [`openspec/specs/`](../openspec/specs/) say what the app does. The [decision records](decisions/README.md) fix the stack. This page fills in the rest, and the [test plan](test-plan.md) says how each rule is tested. If this page and a product rule disagree, the product rule wins: fix this page.

Contents: [shape](#shape), [state](#session-state), [data](#data-model), [API](#api), [sync](#keeping-the-phones-in-step), [optimistic updates](#optimistic-updates), [TMDB](#tmdb), [deck](#building-a-batch), [results](#results-and-the-shared-list), [phone](#on-the-phone), [settings](#settings), [slices](#what-each-slice-builds) and [choices made here](#choices-made-here).

## Shape

```text
phone (React, TanStack Query)
   |  actions: HTTP requests      ^  views: Server-Sent Events
   v                              |
server (Node, Hono) ----- game rules ----- SQLite
                              |
                         deck builder ----- TMDB gateway ----- api.themoviedb.org
phone <------------------------------------------------------- image.tmdb.org
```

| Module | Holds | May not |
| --- | --- | --- |
| `shared` | View and action types, `screenFor`, `applyPending`, result rules | Do any input or output |
| `server/http` | Routes, event stream, device cookie, request checks | Hold game rules |
| `server/game` | The session state machine and views | Call TMDB |
| `server/deck` | Profiles, candidate queries, batch composition | Call TMDB except through the gateway |
| `server/tmdb` | The gateway: the only code that calls the TMDB API | Know about sessions |
| `server/store` | SQLite | Hold game rules |
| `web` | Screens and the action queue | Decide results |
| `test/support` | Fake TMDB, made-up movies, fake clock | Ship in the image |

F1 sets the folder layout and package manager. The boundaries above should survive whatever it picks.

## Session state

A session is `open` or `ended`, and an open one is in one phase.

```text
lobby -> picking -> preparing -> swiping -> list <-> preparing -> swiping -> list
                        ^            |
                        |            v
                        +------- no_match
```

| From | Event | To |
| --- | --- | --- |
| no session | A person starts one | `lobby` |
| `lobby` | Either taps start, with both present | `picking` |
| `picking` | Both have finished picking | `preparing` |
| `preparing` | The batch is stored | `swiping` |
| `preparing` | No unshown movie matches, after a list | `list`, with "no more movies" |
| `preparing` | No unshown movie matches, otherwise | `picking`, both not finished, with "no more movies" |
| `preparing` | A person goes back to the list (only after a list) | `list` |
| `swiping` | Both have sent, and the session has a shared yes | `list` |
| `swiping` | Both have sent, with no shared yes | `no_match` |
| `no_match` | Both are ready for the next batch | `preparing` |
| `list` | Both have asked for more | `preparing` |
| any | Start over, replaced or expired | session `ended` |

Inside a phase each person has their own flags:

- In `no_match`, a person is ready once they choose the next batch. Choosing to change picks clears that and shows them the picking screen. Finishing the changed picks makes them ready.
- In `list`, one person asking for more sets `askedBy`. The other either agrees (the phase changes) or stays (`askedBy` is cleared and the asker is told until the next request). The asker can cancel.

**Screens are derived, not stored.** `screenFor(view)` in `shared` turns a view into a screen: start, lobby, picking, waiting for picks, preparing, swiping, send, waiting for the batch, no match, list, invitation to find more. The same function runs on the server's view and on the view with pending actions drawn on it.

**Expiry.** Creating, joining and every accepted action set `last_activity_at`. A session idle for 12 hours is ended when next looked at, and by a sweep each minute. Heartbeats and open streams are not activity.

## Data model

SQLite through `node:sqlite` ([0004](decisions/0004-storage.md)). Times are UTC milliseconds from an injected clock.

| Table | Columns | Enforces |
| --- | --- | --- |
| `meta` | `key`, `value`: schema version, `store_id`, `rev` | |
| `session` | `id`, `status`, `phase`, `batch_size` (10 or 20), `seed`, `created_at`, `last_activity_at`, `ended_reason`, `more_asked_by`, `stay_notice_for`, `no_more_movies`, `decades` (a JSON list, empty for any year) | A unique index over open sessions: at most one |
| `participant` | `id`, `session_id`, `device_hash`, `name`, `seat` (1 or 2), `picks_done`, `next_ready`, `last_seq` | Unique (`session_id`, `seat`): at most two. Unique (`session_id`, `device_hash`) |
| `pick` | `participant_id`, `kind` (genre or theme), `ref` | Primary key over all three |
| `added_movie` | `participant_id`, `movie_id`, `tag` (want or like), `title`, `year`, `poster_path`, `genre_ids` | One tag per person and movie |
| `batch` | `id`, `session_id`, `number`, `created_at` | Unique (`session_id`, `number`) |
| `batch_movie` | `batch_id`, `session_id`, `position`, `movie_id`, `card` (JSON), `added_by` | Unique (`session_id`, `movie_id`): no repeats |
| `vote` | `batch_id`, `position`, `participant_id`, `answer` (yes, no or super) | One per person and movie. A unique index over `super` answers by participant: one Super Yes |
| `sent` | `batch_id`, `participant_id` | |

- Each change runs in one transaction with no `await` inside it, raises `rev`, and publishes views only after it commits. That is what makes "both at once" safe.
- Sharing results are worked out from votes and never stored.
- Ending a session deletes its picks, movies, batches and votes. The session and participant rows stay, so a replaced phone can be told why. TMDB data therefore never outlives its session, well inside the six-month limit.
- A batch is stored in one transaction, complete or not at all.

## API

JSON over HTTP, same origin only. Every body is checked against a schema.

| Route | Does |
| --- | --- |
| `GET /api/health` | Says the server and database are up. Never calls TMDB |
| `GET /api/config` | Image address and, if set, the public address for the QR code |
| `GET /api/view` | The caller's view once, for tests and for checking with `curl` |
| `GET /api/events` | The caller's view as a stream |
| `POST /api/sessions` | Start: `{name, replace?}`. 409 with the current view if one is open and `replace` does not name it |
| `POST /api/sessions/{id}/join` | Join: `{name}`. 409 if two other phones hold it |
| `DELETE /api/sessions/{id}` | Start over. Ending an ended session succeeds |
| `POST /api/sessions/{id}/actions` | Everything a person does inside a session |
| `GET /api/search?q=` | Movie search: up to 10 of `{movieId, title, year, posterPath, genreIds}` |
| `GET /api/movies/{id}` | Details: director, top cast and trailer link |
| `GET /api/movies/{id}/watch` | Where to watch in Australia: services to stream from, places to rent or buy, and TMDB's page |

Search, details and where to watch need a participant. When TMDB cannot serve them they answer 503 with `{error: 'busy' | 'unreachable', retryAfterMs?}`.

### Identity

The first response to a browser sets a random 128-bit device token in an `HttpOnly`, `SameSite=Lax` cookie that lasts a year, without `Secure` ([0005](decisions/0005-plain-http-on-home-wifi.md)). The server stores only its hash. A participant is a device in a session. The name is kept in the phone's `localStorage` and sent when starting or joining, 1 to 20 characters.

There are no accounts: anyone on the home Wi-Fi can use the app. Requests that change something must be `application/json` with an `Origin` matching the host, so another web page cannot act for a phone.

### Actions

Each action is `{seq, type, ...}`. `batch` names a batch number, so a late action for an old batch is refused.

| Type | Fields | Allowed when |
| --- | --- | --- |
| `setBatchSize` | `size` | `lobby` |
| `start` | | `lobby`, two present |
| `setPicks` | `genres`, `themes` (the whole set) | Picking |
| `setDecade` | `decade` (2020 back to 1950 in tens, or older), `on` | Picking |
| `setMovie` | `movieId`, `tag` (or null to remove), `title`, `year`, `posterPath`, `genreIds` | Picking. At most five tagged want |
| `donePicking`, `editPicks` | | Picking or `no_match`. Done needs at least one pick |
| `answer` | `batch`, `position`, `answer` | `swiping`, not sent, `position` is the next unanswered |
| `undo` | `batch`, `position` | `swiping`, not sent, `position` is the latest answered |
| `send` | `batch` | `swiping`, all answered |
| `nextBatch` | `batch` | `no_match` |
| `askMore`, `cancelMore`, `stay` | `batch` | `list` |
| `retry`, `backToList` | | `preparing` |

- `seq` rises with every action a phone creates. The view carries the person's `lastSeq`. An action with `seq` at or below it has already been handled and gets 200 with the current view. This delivers each action once, even if a late duplicate arrives after an undo.
- `lastSeq` moves only for accepted actions.
- An action whose effect already holds is accepted and changes nothing: both asking for more at once, or a second `donePicking`.
- A refusal is 409 with `{error, view}`. An ended session is 410. Neither is retried.
- Picking actions never wait on TMDB. A movie's keywords are fetched later, while the batch is prepared.

### The view

One function builds every view, from the database and one participant. It is the only thing a phone is told.

```ts
interface View {
  storeId: string
  rev: number
  open: { sessionId: string; startedBy: string; full: boolean } | null // for a phone not in it
  notice: { kind: 'replaced'; sessionId: string } | null // the phone remembers that it was read
  session: null | {
    id: string
    phase: Phase
    batchSize: 10 | 20
    decades: (number | 'older')[] // shared; none means any year
    me: { name: string; lastSeq: number; picksDone: boolean; nextReady: boolean; picks: Picks; superYes: MovieRef | null; added: AddedMovie[] }
    partner: null | { name: string; picksDone: boolean; nextReady: boolean; answered: number; sent: boolean }
    batch: null | { number: number; movies: Card[]; answers: (Answer | null)[]; sent: boolean }
    preparing: null | { fromList: boolean; delayed: boolean; problem: 'busy' | 'unreachable' | null }
    askedMore: 'me' | 'partner' | null
    stayNotice: boolean
    noMoreMovies: boolean
    list: null | { entries: ListEntry[]; nothingNew: boolean }
  }
}
```

`batch` is the latest one while swiping and afterwards, so that the phone can say which batch an action is for. `partner` never carries picks, added movies, answers or a Super Yes. A `Card` is `{movieId, title, year, runtime, rating, genres, score, overview, posterPath, addedByMe}`, with missing facts left out. `addedByMe` is true only when this person tagged it "want to watch". A `ListEntry` is `{card, superBy, isNew}`, where `superBy` lists `'me'` and `'partner'`.

## Keeping the phones in step

- `GET /api/events` sends a `view` event on connecting and again whenever that device's view changes. Every message is the full view, so there is nothing to replay.
- It sends a `ping` event every 10 seconds. A comment line would not do: the browser does not show comments to the page.
- The phone accepts a view only if `storeId` changed or `rev` is higher than the one it holds. `rev` is one counter for the whole database, so views of different sessions compare too.
- The phone closes and reopens the stream when the page becomes visible, when the browser comes online, and after 25 seconds of silence. It does not wait for the browser's own retry, which is how state is back within 2 seconds.
- "Reconnecting" shows while the stream is down or an action is being retried.

## Optimistic updates

As decided in [0009](decisions/0009-data-on-the-phone.md).

```text
shown = applyPending(serverView, pendingActions)
```

- The cached server view is written only by the stream and by action replies, both through the `rev` check.
- `applyPending` draws the pending actions with `seq` above `me.lastSeq`, in order. So when a pushed view already includes an action whose reply is still on the way, it is not applied twice.
- It may change only the person's own side: picks, added movies, own answers, own Super Yes, batch size, the chosen decades and own readiness. It never changes `phase`, `partner`, `list` or `batch.movies`. An action that no longer fits the view does nothing.
- All actions go through one TanStack mutation key and one `scope`, so they are sent one at a time in order. Their functions are registered with `setMutationDefaults`.
- Network errors, timeouts (8 seconds) and 5xx answers are retried for ever, waiting 1, 2, 4 and then 5 seconds. A 4xx answer drops the action, and the person is told unless the session has ended.
- Pending actions are saved to `localStorage`, including ones between retries. On load **every** restored action is restarted, not only paused ones. The app keeps this list itself, and writes it as each action is made: TanStack's persister writes at most once a second, which can lose the last answer.
- A new `seq` is one above the larger of the number saved on the phone and `lastSeq`, and is saved as soon as it is used.

| Shown at once | Waits for the server |
| --- | --- |
| Yes, No, Super Yes after its confirm, undo, the next card | Starting, joining, ending and `start` |
| Picks, tags, done picking, batch size | Results, the list, a new batch |
| Ready for next, asking for more, cancelling, staying | Anything about the other person |

"Send my answers" shows "Sending" at once and the waiting screen only when confirmed.

## TMDB

As decided in [0006](decisions/0006-movie-data.md). The server alone calls the API, with `language=en-AU` and `region=AU`. The token is read from `TMDB_API_READ_TOKEN` and is never logged or sent to a phone. It is optional at start-up, because a proxy adds it in cloud threads. A 401 is logged as "check the token".

### The gateway

One function, `tmdbGet(path, query, {kind, signal})`, where `kind` is `background` (preparing a batch) or `interactive` (search, details and where to watch).

In order, a request:

1. Is answered from the cache if it succeeded in the last 24 hours. The cache is in memory, at most 2,000 entries, least recently used out first.
2. Joins an identical request already queued or in progress.
3. Waits in one first-in, first-out queue. At most 4 are in progress, and at most 20 start in any one second.
4. Times out after 10 seconds.

When TMDB answers 429:

- The whole queue pauses. Nothing is sent until the pause ends.
- The pause is what `Retry-After` says, in seconds or as a date. Without it, it is 1, 2, 4 and then 8 seconds, each plus up to 20% at random. A success resets the steps. Several requests refused by the same burst count as one step.
- A background request goes back to the front of the queue. An interactive one fails at once as `busy` with the time left, as does any new interactive request during the pause.

A 5xx answer, timeout or network error retries a background request on the same 1, 2, 4, 8 second steps without pausing the queue, and fails an interactive one as `unreachable`. A 404 is returned as "not found" and not retried. Any other refusal is logged and fails as `unreachable`, and the job below tries again after 8 seconds.

### Preparing a batch

One job per session, held in memory, so two people finishing together cause one fetch.

| Time without a batch | What both phones see |
| --- | --- |
| Under 2 s | Getting movies |
| Over 2 s | "Still getting movies" |
| Over 30 s | TMDB is busy (last refusal was 429) or cannot be reached, with "Try again" |
| 10 minutes | The job stops. "Try again" starts a new one |

- While the job runs, "Try again" skips its current backoff wait, never a 429 pause, and starts nothing new.
- A job that ends for any reason cancels its queued requests.
- A restarted server starts a job for any session left in `preparing`.
- The builder returns a batch, "none left" or "failed". It may return a short batch or "none left" only after every query has been read to its last page without error. A failure can never produce either.

### What is called when

| Moment | Calls |
| --- | --- |
| Genre and theme picking | None. The 19 genres and the 20 themes with their keyword ids are constants in the code |
| Typing in movie search | `/search/movie` after a 300 ms pause, for 2 or more characters, with `include_adult=false` |
| Preparing a batch | For each added movie, `/movie/{id}?append_to_response=keywords` and `/movie/{id}/recommendations`. The `/discover/movie` queries below. For each movie chosen, `/movie/{id}?append_to_response=release_dates` for runtime and Australian rating |
| Opening details | `/movie/{id}?append_to_response=credits,videos` for that card and the next one |
| Opening a movie on the shared list | Also `/movie/{id}/watch/providers`, for where to watch. Nothing else asks for it |

The theme constants start from [`capture.py`](research/tmdb/capture.py). The Australian rating is the first non-empty certification for `AU`, theatrical release first. A movie TMDB no longer has is dropped and another chosen.

Phones load posters from `TMDB_IMAGE_BASE`: `w500` and `w780` through `srcset` on cards and the list's top pick, `w342` in the rest of the list, and `w92` to take the screen's colour from, and for the logos of streaming services.

## Building a batch

### Profiles

For each person:

- **Genres:** those picked, plus the two most common genres of their added movies (ties go to the one listed first on the movie).
- **Themes:** those picked, plus any of the 20 whose keyword one of their added movies has.
- **Recommendations:** TMDB's, from each added movie.

### Candidates

All discover queries sort by popularity, set the quality floor and keep to the chosen decades. A query takes one stretch of dates, so each query is asked once for each stretch of neighbouring decades. In TMDB, `|` means any and `,` means all.

- For each person: one query for any of their genres, one for any of their themes.
- For each person: one for each pair of their own genres, up to four pairs picked at random.
- For movies that match both: one query for A's genres with B's themes, and one the other way round. Then one for each pair of an A genre with a B genre, and of an A theme with a B theme, in random order, until there are three times as many shared candidates as needed or no pairs are left.
- From each query, page 1 gives the page count, and two pages are picked at random from the first ten. If that leaves too few unshown movies, further pages are read until there are enough or none are left.

A movie matches a person when it has one of their genres, came from a query for one of their themes, or was recommended from their movie.

Every candidate, recommendations included, must pass one filter: 200 or more votes, score 6.0 or higher, released 90 or more days ago, has a poster and a description, and is not adult (TMDB's `adult` or `softcore` flag). Discover is asked for those dates by first release date. Recommendations are not asked for by date, and the dates TMDB lists are Australian ones, no earlier than the first release. So a recommendation listed before every chosen decade is dropped, and the movie's own page has the last word on any other: one outside the decades is replaced. One listed outside the decades does not count towards having enough to fill a batch. Then drop movies already shown in the session, and "something like this" movies the other person has not tagged "want".

### Composition

A person's score for a movie is 1 for each of their genres it has, up to 2, plus 2 for a theme match, plus 3 if recommended.

1. **Wanted:** every "want to watch" movie not yet shown, once each. They skip the floor and the decades, but not the adult check.
2. **Shared:** one place in five of the batch, rounded down, from movies that match both, ordered by the lower of the two scores and then the sum. A movie both asked to watch uses one of these places.
3. **Turns:** fill the rest one at a time. Whoever has fewer movies of their own in the batch goes next, counting those they asked to watch; a tie is settled at random. A turn takes that person's best movie that matches only them. With none left, it takes a shared one.
4. **Top up:** when one person has neither, the other's turns carry on.
5. Shuffle the whole batch.

Equal scores are ordered at random. Popularity decides nothing after the candidates are fetched. All randomness comes from one generator seeded by the session's `seed` and the batch number, so a test with a fixed seed and fixed movies gets the same batch every time.

## Results and the shared list

A pure function of the session's sent batches and votes.

- A **shared yes** is a movie both answered yes or super.
- With no shared yes there is no list, whatever Super Yeses were used.
- Otherwise the list is every shared yes plus every movie with one super and one no.
- Order: both super, then super and yes, then both yes, then super and no. Ties keep batch and position order.
- An entry is **new** if it came from the latest batch and the session already had a list before that batch. `nothingNew` is true when the session had a list and the latest batch added nothing.

## On the phone

| Rule | How |
| --- | --- |
| No pull to refresh | `overscroll-behavior: contain` on the page |
| Swipe without scrolling | `touch-action: pan-y` on the card, with a horizontal drag in Motion |
| Swipe threshold | Past 35% of the card's width, or faster than 500 px a second. Starting values, to tune on the two phones |
| Back closes a sheet or dialog | Opening one adds a history entry. Back removes it. Leaving the app loses nothing, since the server holds the state |
| Posters are ready | Load and decode every poster of the batch, and read its colour, before the first card. The getting movies screen shows meanwhile, for 8 seconds at most |
| No layout shift | Reserve the poster's 2:3 box before it loads |
| Reduced motion | Fade instead of fly |
| Plain HTTP | No service worker, wake lock, clipboard or `crypto.randomUUID()` |
| QR code | Drawn on the phone from the public address if set, else the page's own address |

### Look

The design system is in `src/web/design/`: tokens, fonts and components, shown in the [component gallery](development.md#component-gallery) ([0010](decisions/0010-styling-and-gallery.md)). Screens are built from these.

- A screen takes its colour from the poster of the movie on it, and stays readable for any poster ([0011](decisions/0011-poster-colour.md)). It changes once that poster has been read.
- The fonts are served by the app ([0012](decisions/0012-bundled-fonts.md)).
- Nothing is written over a poster, apart from the Yes and No stamps while a card is moving.

## Settings

Read from the environment, with a git-ignored `.env` and a committed `.env.example`.

| Name | Default | For |
| --- | --- | --- |
| `TMDB_API_READ_TOKEN` | none | TMDB |
| `TMDB_API_BASE`, `TMDB_IMAGE_BASE` | TMDB's addresses | Tests point them at the fake TMDB |
| `TMDB_MAX_PER_SECOND`, `TMDB_MAX_IN_FLIGHT` | 20, 4 | The gateway |
| `PORT`, `DATA_DIR` | 3000, `/data` | The server |
| `PUBLIC_URL` | none | The QR code, when the app is opened as `localhost` |
| `DELAY_NOTICE_MS`, `GIVE_UP_NOTICE_MS` | 2000, 30000 | Shortened in browser tests |
| `FIXED_SEED` | none | Honoured only when `NODE_ENV=test` |

## What each slice builds

| Slice | Parts |
| --- | --- |
| F1 | Layout, Docker, `/api/health`, `.env.example` |
| F3 | Fake TMDB with faults and a request log, made-up movies, local posters, fake clock |
| D2 | Tokens, fonts, components, poster colour, gallery, the `Card` type |
| P1 `add-sessions` | Store, session routes, device cookie, views, stream, action queue, `applyPending`, expiry, About |
| P2 `add-genre-picking` | Picking actions and screens |
| P3 `add-swiping` | Gateway, deck builder, preparing job, cards, answers, undo, send, details |
| P4 `add-matching` | Result rules, `no_match`, list |
| P5 `add-super-yes` | Super Yes and its flags |
| P6 `add-movie-search` | Search, added movies, tags, profiles from movies |
| P7 `add-more-batches` | Asking for more, new marks |

The action queue and `applyPending` are built in P1, before there is anything to get out of order, so later slices only add action types.

## Choices made here

Small defaults the product spec did not cover. Change any by saying so.

1. While more movies are being fetched after a list, either person can go back to the list. This keeps the list usable when TMDB is down.
2. After no match, finishing changed picks counts as being ready for the next batch.
3. Automatic retries stop after 10 minutes. "Try again" starts them again.
4. Movie search starts at 2 characters, so a one-letter title cannot be searched.
5. Runtime and rating need one TMDB call for each movie in a batch, made while it is prepared. Director, cast and trailer are fetched only when a card is opened, as [0006](decisions/0006-movie-data.md) says.
6. The next batch is not prepared ahead of time. Add that if the live check misses the 3 second target in [0008](decisions/0008-quality-gates.md).
