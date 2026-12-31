# 0004: SQLite on a named Docker volume

Status: Accepted by Jack on 31 December 2026 (UTC).

## Context

One process, two users and little data. A session must survive a restart.

## Decision

- SQLite through Node's built-in `node:sqlite`, behind one small storage module so it can be swapped.
- The database sits on a named Docker volume, not a folder shared from Windows, because SQLite's write-ahead log does not work over network file systems.
- The shared list is worked out from the votes, not stored.
- No data from TMDB is kept longer than 6 months.

## Not chosen

| Option | Why not |
| --- | --- |
| Memory only | A session is lost on restart |
| `better-sqlite3` | Mature, but needs a native build |
| Postgres | A second container for no gain |

## What follows

`node:sqlite` is marked "release candidate" rather than "stable". The storage module limits what a change in it could break.

Source: [architecture report](../research/r3-architecture-and-performance.md).
