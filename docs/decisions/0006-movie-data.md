# 0006: TMDB, called only by the server

Status: Proposed

## Context

Jack has a key for The Movie Database (TMDB). Use is free for non-commercial projects.

## Decision

- TMDB API version 3, called only by the server. The server reads the "API Read Access Token" from `TMDB_API_READ_TOKEN`.
- Phones load posters straight from `image.tmdb.org`, at `w500` or `w780` for cards and smaller sizes for lists. Never `original`.
- Decks are built from `/discover/movie` and `/movie/{id}/recommendations`. `/movie/{id}/similar` is not used, because its results are close to random.
- Themes are a short, hand-picked list, each mapped to one TMDB keyword.
- Requests use `language=en-AU` and `region=AU`.

## What follows

- The app needs an About screen with an approved TMDB logo and the line "This product uses the TMDB API but is not endorsed or certified by TMDB."
- TMDB data is not kept longer than 6 months. This limit comes from a third party's summary of TMDB's terms, so Jack, as key holder, may want to read [the terms](https://www.themoviedb.org/api-terms-of-use).
- Tests use made-up movies in TMDB's shape. The samples in `docs/research/tmdb/samples/` are re-captured or deleted by 30 June 2027.
- The scoring weights and quality floor in the research are starting guesses for the product and technical specs.

Source: [movie data report](../research/tmdb.md).
