# 0003: The server holds all state; phones use HTTP requests and Server-Sent Events

Status: Proposed

## Context

Two phones must see the same deck and the same results, and either may lock or lose Wi-Fi at any moment.

## Decision

- The server is the only source of truth. It applies every rule: votes, the Super Yes limit, the end of a batch and the shared list.
- A phone sends each action as an idempotent HTTP request and retries it if it fails. The reply carries the new view. [0009](0009-data-on-the-phone.md) sets how the phone does this.
- Each phone holds one Server-Sent Events stream. Every message is that person's full current view with a version number, so reconnecting needs no replay.
- One person's votes are never sent to the other person's phone before the shared list allows it.
- Each phone is identified by a random token in an `HttpOnly` cookie, so a refresh or locked screen keeps the same seat.
- Each batch is built once and stored. A unique (session, batch number) stops two being created.
- The server creates all IDs, because `crypto.randomUUID()` is missing over plain HTTP.

## Not chosen

| Option | Why not |
| --- | --- |
| WebSockets | Works, but two-way messaging is more than this needs |
| Polling | Slower or wasteful |
| Peer to peer or CRDTs | Far more complex than two users and one server need |

## What follows

A match or batch change should reach the other phone within 500 ms, and a phone should restore its state within 2 seconds of reconnecting.

Source: [architecture report](../research/r3-architecture-and-performance.md).
