# 0006: TMDB, called only by the server and kept under its rate limit

Status: Accepted by Jack on 31 December 2026 (UTC).

## Context

Jack has a key for The Movie Database (TMDB). Use is free for non-commercial projects.

## Decision

- TMDB API version 3, called only by the server. The server reads the "API Read Access Token" from `TMDB_API_READ_TOKEN`.
- Phones load posters straight from `image.tmdb.org`, at `w500` or `w780` for cards and smaller sizes for lists. Never `original`.
- Decks are built from `/discover/movie` and `/movie/{id}/recommendations`. `/movie/{id}/similar` is not used, because its results are close to random.
- Themes are a short, hand-picked list, each mapped to one TMDB keyword.
- Requests use `language=en-AU` and `region=AU`.

## Rate limits

TMDB's limit is ["somewhere in the 40 requests per second range"](https://developer.themoviedb.org/docs/rate-limiting) and can change. The app stays well under it, and copes if it is limited anyway.

Staying under it:

- One server module makes every TMDB API call.
- It starts at most 20 requests a second, with at most 4 in progress. The rest wait in a queue. Both numbers are settings.
- Identical requests made at the same time, from either phone or a repeated tap, are sent once, and responses are cached on the server for up to a day, so repeats cost nothing.
- Movie search waits until typing pauses for 300 ms and needs at least 2 characters.
- Extra details are fetched only for an opened card and the next one or two.

If TMDB answers 429 (too many requests):

- The whole queue pauses, not only the refused request. Nothing is sent to TMDB until the wait is over, even if someone taps "Try again".
- The server waits as long as `Retry-After` says. Without it, it waits about 1, 2, 4 and then 8 seconds, with a little randomness.
- It keeps retrying by itself. After 30 seconds without success it reports that the movie service is busy.
- A limit is never reported as "no more movies".
- The session and votes are kept, and stored batches and the shared list keep working. A half-built batch is never shown or stored, so trying again is safe.

Tests use a fake TMDB that returns 429, and check the cap, the pause, the retries and the 30-second report. What the two people see is set by the product spec.

## What follows

- The app needs an About screen with an approved TMDB logo and the line "This product uses the TMDB API but is not endorsed or certified by TMDB."
- TMDB data is not kept longer than 6 months. This limit comes from a third party's summary of TMDB's terms, so Jack, as key holder, may want to read [the terms](https://www.themoviedb.org/api-terms-of-use).
- Tests use made-up movies in TMDB's shape. The samples in `docs/research/tmdb/samples/` are re-captured or deleted by 30 June 2027.
- The scoring weights and quality floor in the research are starting guesses for the product and technical specs.

Source: [movie data report](../research/tmdb.md).
