# Development

## Layout

| Folder | Holds |
| --- | --- |
| `src/shared/` | Types and rules used by both the phone and the server |
| `src/server/` | The Node server: `http/`, `game/`, `store/`, `tmdb/` |
| `src/web/` | The React app that the phones load: `screens/`, and `data/` for the view stream and action queue. The design system is in `design/`, its gallery in `gallery/` |
| `test/unit/`, `test/api/` | Vitest |
| `test/browser/` | Playwright, with screenshot baselines |
| `test/support/` | Fake TMDB, made-up movies and fake clock. Never shipped |
| `scripts/` | The checks and the merge script |

What each module may and may not do is in the [technical spec](technical-spec.md#shape). Lint enforces the import rules.

## Tools

Chosen in the foundations tasks (F1, F2):

- One package, managed with **npm**, which ships with Node. Versions are pinned and locked.
- **ESLint** with typed rules, and **Prettier** for formatting.
- The server's TypeScript runs directly on Node 26, with no build step. So imports name the `.ts` file, and TypeScript syntax that Node cannot strip, such as `enum`, is not allowed.

## Checks

Everything runs in containers, so nothing but Docker and git needs installing.

```sh
scripts/check.sh                      # everything
scripts/check.sh unit                 # one check; see the script for the names
scripts/check.sh format               # reformat the code
scripts/check.sh update-screenshots   # redraw screenshot baselines
```

Tests, lint and spec checks run with no network at all. Browser tests load the app from `http://movie.test`, which the browser treats as insecure, the same as the phones on the home Wi-Fi.

## Component gallery

Every component of the design system, one to a screen, with made-up movies. It is served beside the app at `/gallery.html`, for example <http://localhost:3000/gallery.html>. The swipe screen there works: drag, answer, undo and open the details.

- Colours, type, spacing, shapes and motion are named in `src/web/design/tokens.css`. Use those names. A new colour is a new token.
- A new component gets a story in `src/web/gallery/stories.tsx`, its id in `test/browser/design.spec.ts`, and a screenshot from `scripts/check.sh update-screenshots`.
- Components draw and report taps. They fetch nothing and hold no game rules.

## Writing tests

- `startFakeTmdb()` serves [made-up movies](../test/support/movies.ts) in TMDB's shape, with local posters. It can rate limit, delay, fail or drop requests, and it keeps a timed log.
- `createFakeClock()` moves time by hand. Server code takes a `Clock` rather than reading the time itself.
- `startAppServer()` runs the real server for a browser test, on a throwaway database. Give it environment variables to point it at the fake TMDB.
