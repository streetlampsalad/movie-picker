# Keep the loading words the same

## Why

After 2 seconds the loading screen changes from "Getting movies" to "Still getting movies". Against
real TMDB a batch takes about that long, so the words change just before the cards arrive. Jack
asked for them to stay the same the whole time.

## What Changes

- The loading screen says "Getting movies" until the batch is shown.
- The 2 second notice goes, with the `DELAY_NOTICE_MS` setting.
- After 30 seconds without a batch, it still says whether TMDB is busy or cannot be reached, and
  offers to try again.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `movie-service`: a short delay no longer changes what the phones say.

## Impact

The view no longer says whether a fetch is delayed.
