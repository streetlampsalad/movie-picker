# 0001: A web app in TypeScript, using React, Vite and Motion

Status: Accepted by Jack on 31 December 2026 (UTC).

## Context

Two people at home, both on Android phones. The app must run locally in Docker, and agents must be able to check their own work.

## Decision

- A single-page web app, opened in Chrome on each phone. Nothing to install from a store.
- TypeScript for both the app and the server. Use TypeScript 6.0 while `typescript-eslint` does not support 7.
- React and Vite for the app.
- Motion (`motion/react`) for swipe gestures and animation.

## Not chosen

| Option | Why not |
| --- | --- |
| Native Android, React Native or Flutter | Needs sideloading, still needs a server, and agents would need an Android emulator to check their work |
| Svelte or SvelteKit | Much smaller (14 KB against 123 KB in a rough one-card test), but React has more component and gallery tooling and more examples for agents |
| Next.js | Its server rendering and routing solve problems this app does not have |

## What follows

- Initial JavaScript has a budget of 180 KB gzip ([0008](0008-quality-gates.md)).
- Drag feel can only be judged on the two real phones.

Source: [architecture report](../research/r3-architecture-and-performance.md).
