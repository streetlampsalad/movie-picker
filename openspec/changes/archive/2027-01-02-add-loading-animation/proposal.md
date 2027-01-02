# Add a popcorn animation to the loading screen

**Status: Jack chose this animation from three drawings on 2 January 2027. Built.**

## Why

The screen shown while movies are fetched has only words. Jack asked for a movie themed animation that
keeps the loading state showing. [The research](../../../../docs/research/loading-animation.md) compares
ways to draw it.

## What Changes

- Popcorn pops out of a striped bucket, in a loop, above the loading words.
- It keeps going while the posters load.
- With reduced motion nothing moves, and the picture fades gently.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `app`: what the loading screen shows.

## Impact

One new component in the design system, its colour tokens and a gallery story with a screenshot. No
server changes, stored data or new dependencies.
