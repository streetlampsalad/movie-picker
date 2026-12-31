# R3: Architecture and performance

Research date: 31 December 2026 (UTC). Status: recommendation, awaiting approval in S1. No app code was written.

## Recommendation

Build a **web app**, served by **one Docker container** on the home computer and opened in Chrome on both Android phones.

| Concern | Choice |
|---|---|
| App type | Web app (single-page), add-to-home-screen friendly |
| Language | TypeScript end to end |
| Frontend | React + Vite |
| Swipe gestures and animation | Motion (`motion/react`) |
| Server | Node 26 (LTS) + Hono; also serves the built frontend |
| Keeping phones in sync | Server holds all state. Phones send actions with normal HTTP requests and receive updates over Server-Sent Events (SSE) |
| Storage | SQLite through Node's built-in `node:sqlite`, on a named Docker volume |
| Joining | One tap to join the open session; a QR code gets the second phone to the app |
| Movie images | Loaded by the phone straight from TMDB's image server; TMDB API calls go through our server |
| Transport | Plain HTTP on the home network to start |

The one trade-off to approve is the last row. Plain HTTP is by far the simplest, but it limits some phone features (see "How the phones reach the app").

## Web app or native

| Option | For | Against | Verdict |
|---|---|---|---|
| **Web app** | Nothing to install, one codebase, fits "runs locally in Docker", agents can test it with two headless mobile browsers | Gestures need care; some features need HTTPS | **Recommended** |
| Native Android (Kotlin, Compose) | Best gesture feel and device access | Sideloading APKs, still needs a server for sync, agents need an Android emulator to check their work | No |
| React Native / Expo or Flutter | Near-native feel | Same sideloading and emulator costs, for two users at home | No |

## Frontend framework

Measured with throwaway builds of one swipe card (Vite 8.4.6, production build, gzip):

| Build | JavaScript |
|---|---|
| React 19.3.1 only | 67 KB |
| React 19.3.1 + Motion 15.1.0 (drag, exit animation) | 123 KB |
| Svelte 5.64.0 (hand-written drag, built-in spring) | 14 KB |

The Svelte build is not feature-equivalent, but it is clearly much smaller.

- **React + Vite (recommended).** The widest choice of accessible component and gallery tooling for the design-system phase, and the most examples for agents to draw on. On home Wi-Fi the extra ~110 KB costs very little, and it is cached after the first load.
- **Svelte / SvelteKit.** A sound second choice. Pick it if the smallest, fastest app matters more than ecosystem.
- **Next.js.** Its server rendering and routing solve problems this private two-person app does not have.

For swiping, use Motion. `react-tinder-card` (last published November 2023) and `@use-gesture/react` (March 2024) have had no recent releases.

## Keeping the two phones in sync

**The server is the only source of truth.** Rules (who has voted, Super Yes limit, when a batch ends, what is on the shared list) are computed on the server.

- A phone sends each action as an idempotent request, for example `PUT /api/sessions/{id}/votes/{movieId}`.
- A phone holds one SSE stream open. Every message is that person's **full current view** with a version number, not a change to apply. Reconnecting after a locked screen or lost Wi-Fi then needs no replay logic.
- Unsent swipes are queued on the phone and retried.
- The server sends a heartbeat on idle streams, and the app reopens the stream when it returns to the foreground.
- Do not send one person's individual votes to the other before there is a match.
- Creating the next batch must happen once, even if both phones finish at the same moment: make (session, batch number) unique in the database.

| Option | Verdict |
|---|---|
| **SSE + HTTP requests** | **Recommended.** Reconnection is built into the browser, it needs no client library, and an agent can watch it with `curl`. Hono has a `streamSSE` helper |
| WebSockets (`ws`, Socket.IO) | Works well too. Two-way messaging is more than this needs |
| Polling | Simplest, but slower or wasteful |
| Firebase, Supabase or another hosted service | Breaks "runs locally" |
| Peer to peer or CRDTs | Far more complex than two users and one server need |

## Joining a session

This follows the pattern in the [UI and UX report](ui-ux.md): one household, so one open session at a time and no code to type.

1. The first person taps "Start a session".
2. Their lobby shows a QR code holding the app's address, with the address in text underneath.
3. The second person scans it with the camera app (or opens their bookmark) and taps "Join".
4. Each phone gets a random participant token in an `HttpOnly` cookie (without the `Secure` flag, because of plain HTTP), so a refresh or locked screen rejoins the same seat. A third device is refused.
5. An abandoned session needs a way out: a "Start over" action and an expiry.

If more than one session at a time is ever wanted, add a four-letter code.

Build the QR code from the address the browser is already using. A container cannot reliably work this out for itself: in a test, a container saw its own address as `172.17.0.2` while the request arrived on a different one. Offer an optional `PUBLIC_URL` setting for the case where the app is opened through `localhost` on the computer.

## Storage

SQLite is enough: one process, two users, small data. `node:sqlite` is built into Node, so there is no native module to compile. It is marked "release candidate" (not yet "stable") in the Node 26.3 documentation; it ran without a warning on 26.15.1 in both `node:26-slim` and `node:26-alpine`. Keep it behind a small storage module so it can be swapped.

Put the database on a **named volume**, not a folder shared from Windows. SQLite's write-ahead log does not work over network filesystems, and shared host folders in Docker Desktop are a risk of the same kind.

Suggested tables: `session`, `participant`, `preference` (genre or seed movie, with its "want to watch" or "something like this" tag), `batch`, `batch_movie`, `vote` (yes, no, super). The shared list is derived from votes, not stored.

Alternatives: memory only (sessions vanish on restart), `better-sqlite3` (mature, but a native build), Postgres (a second container for no gain).

## Docker setup

- Multi-stage `Dockerfile`: build the frontend, then copy it and the server into `node:26-slim` (360 MB locally; `alpine` is 253 MB). Run as a non-root user.
- `docker compose up -d` starts everything, with `ports: "3000:3000"`, `restart: unless-stopped`, a health check and the data volume.
- The TMDB key comes from a git-ignored `.env` file at run time. It stays on the server: never in the image, the repository or anything sent to a phone.
- Make the TMDB API and image base addresses settings, so tests can point both at saved responses (task F3).

## How the phones reach the app

The phones open `http://<computer's LAN address>:3000`. Your project folder is on a `D:` drive, so this assumes the computer runs Windows with Docker Desktop. To check in F4:

1. Docker publishes ports on all network interfaces by default. Windows Firewall must allow Docker Desktop's backend process on **Private** networks, and the home Wi-Fi must be set to Private.
2. Reserve a fixed address for the computer in the router, so bookmarks and cookies keep working.
3. Do not depend on a `name.local` address. Android's support for it arrived through a system update and I found nothing confirming it works in Chrome.
4. Android 17 puts local network access behind the "Nearby devices" permission for apps that target it. If a phone cannot open the page, check that permission for Chrome.
5. Guest Wi-Fi and "client isolation" settings on a router block phone-to-computer traffic.

### What plain HTTP costs

Tested in headless Chromium, comparing `localhost` with a LAN-style IP address over HTTP:

| Feature | Over HTTP on a LAN address |
|---|---|
| Server-Sent Events | Works |
| View Transitions, vibration API | Present |
| `crypto.randomUUID()` | **Missing.** Generate IDs on the server |
| Service worker (offline, caching) | **Not available** |
| Screen Wake Lock (keep screen on) | **Not available** |
| Clipboard | **Not available** |
| Full "install app" prompt | **Not available** (Chrome requires HTTPS) |

`localhost` counts as secure, so **tests run on `localhost` will not catch these**. Add a lint rule or a browser test that loads the app over a non-local address.

### HTTP or HTTPS

The UI and UX report asks this report to decide. **Start with plain HTTP.**

- The main loss is that the app cannot hold the screen on. Touches while swiping keep a phone awake anyway, so this mostly affects waiting for the other person. The design already restores the full state when a locked phone wakes.
- The other loss is a true home-screen install. A bookmark or shortcut covers that for now.
- HTTPS adds certificate or phone setup before the first movie night.

Revisit after the trial (P8) if the screen locking is annoying, or choose HTTPS from the start in S1 if keeping the screen on matters to you.

Chrome 154 (October 2026) warns before opening public HTTP sites by default. Private addresses such as `192.168.x.x` are excluded from that default.

Ways to add HTTPS, in rough order of effort: Tailscale (both phones install it), a domain you own with a Let's Encrypt certificate issued by DNS challenge, or your own local certificate authority installed on both phones. Nothing in the design above has to change. These three were not tested.

## Image loading and performance

Measured on 31 December 2026 over 30 popular movies from TMDB, requesting WebP (the `original` row uses 8):

| Poster size | Median | Largest | 20-card batch |
|---|---|---|---|
| `w342` | 30 KB | 68 KB | 0.6 MB |
| `w500` | 59 KB | 117 KB | 1.2 MB |
| `w780` | 139 KB | 269 KB | 2.7 MB |
| `original` | 804 KB | 1.7 MB | ~15 MB |

- Use `srcset` with `w500` and `w780`. A full-width card on a high-density phone needs about 1000 device pixels, so `w780` is the sharp choice. Never use `original`.
- Load straight from `image.tmdb.org`: it serves WebP with a cache lifetime of about a year. A proxy in our server would add work and a hop.
- Fetch and decode the next three posters before they are needed.
- Start building the next batch when someone is about five cards from the end.
- Reserve the image's space before it loads, and show a plain colour placeholder.
- Animate only `transform` and `opacity`.
- Fetch a movie's extra details only when the card is expanded (or for the next card or two). One details call with credits, videos and keywords was 132 KB.

## Speed targets

Measured with Playwright using a mobile viewport against saved TMDB responses, unless noted.

| # | Target | How to measure | Gate |
|---|---|---|---|
| 1 | Initial JavaScript at most 180 KB gzip | Size check on the build output | Every PR |
| 2 | Largest Contentful Paint at most 2.0 s, mobile throttling (web.dev's "good" is 2.5 s) | Lighthouse or Playwright | Every PR |
| 3 | Cumulative Layout Shift at most 0.1 | Same | Every PR |
| 4 | Interaction to Next Paint at most 200 ms with 4x CPU slowdown | Event timing in a browser test | Every PR |
| 5 | The next card's image is already decoded when revealed, on every swipe | Browser test checks `complete` and `naturalWidth` | Every PR |
| 6 | A match or batch change reaches the other phone within 500 ms (95th percentile) | Two browser contexts, one server | Every PR |
| 7 | Vote requests answered within 100 ms (95th percentile) | API test | Every PR |
| 8 | A new batch of 20 ready within 500 ms with saved responses, 3 s with live TMDB | API test; live check by hand | PR / manual |
| 9 | State restored within 2 s of reconnecting | Browser test drops the connection | Every PR |
| 10 | Dragging a card feels smooth: no stutter a person can see | Both real phones (P8) | Manual |

Targets 2, 4, 6 and 7 are starting points. Timings on shared build machines vary, so R4 should decide which block a merge and which only warn.

## Versions checked

From the npm registry and nodejs.org on 31 December 2026: Node 26.15.1 (LTS), React 19.3.1, Vite 8.4.6, Motion 15.1.0, Hono 5.0.7, `@hono/node-server` 2.2.0, Vitest 5.1.2, Playwright 1.66.1.

Two cautions for F1:

- Hono 5.0 came out on 8 December 2026. Agents should read current documentation, not rely on memory of version 4.
- TypeScript's latest is 7.1.2, but `typescript-eslint` 8.79.0 only supports versions below 6.1. Use TypeScript 6.0 with it, or choose a different linter.

## Not verified

- Anything on the actual phones, router or home computer (task F4).
- How Chrome's "Add to Home screen" behaves for an HTTP page on your Android version.
- Whether Chrome currently asks for the Android 17 local network permission.
- The browser feature test used headless Chromium on Linux, so it shows which APIs exist, not how a phone behaves.

## Sources

- Chrome HTTPS by default: <https://blog.google/security/https-by-defau/>
- Chrome install criteria: <https://web.dev/articles/install-criteria>
- Features that require a secure context: <https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts/features_restricted_to_secure_contexts>
- Android local network permission: <https://developer.android.com/privacy-and-security/local-network-permission>
- Chrome Local Network Access (applies to public sites reaching local ones): <https://developer.chrome.com/blog/local-network-access>
- Android `.local` resolution: <https://www.esper.io/blog/android-dessert-bites-26-mdns-local-47912385>
- Docker port publishing: <https://docs.docker.com/engine/network/port-publishing/>
- Docker Desktop networking: <https://docs.docker.com/desktop/networking/>
- SQLite write-ahead log: <https://www.sqlite.org/wal.html>
- Node SQLite: <https://nodejs.org/download/release/v26.3.1/docs/api/sqlite.html>
- Hono streaming helper: <https://github.com/honojs/website/blob/main/docs/helpers/streaming.md>
- Core Web Vitals: <https://web.dev/articles/vitals>
