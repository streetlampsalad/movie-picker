# 0009: TanStack Query on the phone, with optimistic updates

Status: Accepted by Jack on 31 December 2026 (UTC).

## Context

Jack asked for TanStack to be looked at for fetching and caching, and for optimistic updates so the app feels quick. The product spec keeps answers private until both people send a batch, and a lost connection must lose nothing.

## Decision

TanStack Query holds the server's view and sends the person's actions.

- The cached view is written only by the server: its event stream and its replies, which carry the new view. An older version is ignored.
- The screen shows that view with the phone's pending actions drawn on top. A failed action simply drops off, so there is no rollback code.
- A phone's actions go through one queue, so an undo or "send" cannot overtake an answer.
- Network failures and server errors are retried until they succeed. A refusal from the server (a 4xx answer) is not retried: the action is dropped and the person is told.
- Pending actions are saved in the browser and restarted after a reload.
- Each action names its session and batch, so a stale one is refused.

Shown at once: a person's own answers, Super Yes, undo, picks, and readiness. Waits for the server: sessions, results, the shared list, new batches and anything about the other person.

## Not chosen

| Option | Why not |
| --- | --- |
| TanStack DB | Built for many records on the client, still a release candidate, and takes the build over the 180 KB budget |
| Writing guesses into the cache | Flickered in testing when the server pushed an update mid-save |
| Hand-written fetching, or React's `useOptimistic` | Retries, queueing and saving across reloads would be ours to build |

## What follows

- About 12 KB more JavaScript, with saving.
- Browser tests cover a slow save, a failed save, a fast undo and a reload with unsent answers.

Source: [TanStack report](../research/tanstack.md).
