# Swiping (prototype task P3)

## Why

This is the heart of the app: both people answer the same movies, one card at a time.

## What Changes

- How a batch of movies is chosen.
- The movie card, swiping, buttons, details, undo and sending a batch.
- Every poster of a batch is loaded before its first card.
- What people see when TMDB is slow, limited or down.

## Capabilities

### New Capabilities

- `deck`: which movies are in a batch.
- `swiping`: how a person answers them.
- `movie-service`: behaviour when TMDB is slow, limited or down.

### Modified Capabilities

None.

## Impact

Builds on `add-genre-picking`. Depends on choices C1, C2, C4, C5 and C9 in [the product spec](../../../../docs/product-spec.md).
