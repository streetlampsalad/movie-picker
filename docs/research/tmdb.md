# R1: Movie data (TMDB)

Researched 2026-12-31. Every TMDB feature below was run against the live API. Sample responses are in
[`tmdb/samples/`](tmdb/samples/), trimmed to a few items per list.

## Recommendation

1. **Use TMDB v3 from the app's server only.** The phones never see the token. They load posters straight
   from TMDB's image CDN, which needs no key.
2. **Build the deck from `/discover/movie` plus `/movie/{id}/recommendations`.** Do not use
   `/movie/{id}/similar`; its results are close to random.
3. **Offer a short, hand-picked list of themes**, each mapped to one TMDB keyword.
4. **Build each batch once on the server and store it**, so both phones get the same movies in the same
   order. Popularity changes daily, so two separate queries are not guaranteed to match.

## Features and API calls

| App feature | Call | Sample |
| --- | --- | --- |
| Genre list | `GET /genre/movie/list` (19 genres) | [genre-list](tmdb/samples/genre-list.json) |
| Themes | `GET /search/keyword` once, to find ids; then `discover` with `with_keywords` | [search-keyword](tmdb/samples/search-keyword.json), [discover-theme](tmdb/samples/discover-theme.json), [theme-pool-sizes](tmdb/samples/theme-pool-sizes.json) |
| Suggestions from genres | `GET /discover/movie?with_genres=35\|10749` | [discover-genres](tmdb/samples/discover-genres.json) |
| Search for a movie to add | `GET /search/movie?query=` | [search-movie](tmdb/samples/search-movie.json) |
| Genres and themes of an added movie | `GET /movie/{id}?append_to_response=keywords` | [movie-detail](tmdb/samples/movie-detail.json) |
| "Something like this" | `GET /movie/{id}/recommendations` | [recommendations](tmdb/samples/recommendations.json) ([similar](tmdb/samples/similar.json), for contrast) |
| Card: image, title, blurb | `poster_path`, `title`, `release_date`, `overview` from the lists above | [configuration](tmdb/samples/configuration.json), [image-sizes](tmdb/samples/image-sizes.json) |
| Expanded details | `GET /movie/{id}?append_to_response=credits,videos,release_dates` | [movie-detail](tmdb/samples/movie-detail.json) |
| Shared deck, next batch | Server logic over the calls above, excluding movies already shown | [deck-example](tmdb/samples/deck-example.json) |
| Join session, swipe, Super Yes, shared list | App state only. No TMDB call. | |
| Where to watch (out of scope for now) | `GET /movie/{id}/watch/providers` | [watch-providers](tmdb/samples/watch-providers.json) |

## What the live API showed

**Discover.** In `with_genres` and `with_keywords`, a comma means AND and a pipe means OR
(comedy AND thriller with 300+ votes: 203 movies; OR: 7,043). Genres and keywords in one call are ANDed,
so query them separately. A query serves 20 results a page, up to page 500.

**Themes are TMDB keywords, and keywords are uneven.** `heist`, `time travel`, `based on true story`,
`coming of age` and `revenge` have large pools. `feel good` has one well-voted movie and
`romantic comedy` none, so romantic comedy has to be the two genres ANDed (`35,10749`).
The 20 keyword ids in [`capture.py`](tmdb/capture.py) each have at least 29 movies at our quality floor.

**Recommendations beat similar.** `similar` matches on genres and keywords only and returned thousands of
loose matches (for *Paddington 2*: *Chicago*, *The Holiday*). `recommendations` returned *Paddington*,
*Paddington in Peru* and other family films. It is still noisy for some seeds (*The Grand Budapest Hotel*
led with *Lord of War*), so treat it as one signal and apply the quality floor to it.

**Search needs a pick list.** The first hit is not always the intended film ("The Castle" returned
*Castle in the Sky* first), and titles repeat (*Dune* 1984 and 2021). Show poster and year, and show the
year on swipe cards too.

**Card data is reliable for well-voted films.** Across 200 popular movies with 200+ votes, none lacked a
poster, backdrop or overview. Overviews ran 272 characters at the median and 408 at the 90th percentile,
so clamp the blurb to about three lines and let "more" expand it. Tagline, runtime, cast, trailer
(a YouTube key) and the Australian rating come only from the detail call.

**Australia.** Send `language=en-AU` and `region=AU`. Ratings are filterable
(`certification_country=AU&certification.lte=M`). Filtering to Australian digital or disc release dates
(`with_release_type=4|5`) cut the comedy pool to 801 (against 2,818 for a plain 90-day cut-off), so it is too sparse to use as an
"available at home" test.

**Images.** URL is `https://image.tmdb.org/t/p/{size}{poster_path}`. For one poster, served as WebP:

| Size | Bytes |
| --- | --- |
| `w342` | 50 KB |
| `w500` | 68 KB |
| `w780` | 140 KB |
| `original` | 556 KB |

Use `w780` for the card and preload the next two or three. The CDN allows caching for about a year and
sends `access-control-allow-origin: *`.

## Building one deck for two people

[`capture.py`](tmdb/capture.py) implements this as a probe, not as app code.

1. **Profile each person:** the genres and themes they picked, plus the top two genres and any listed
   theme keywords from the movies they tagged.
2. **Collect candidates** for each: two pages of discover by genre, two by theme, and recommendations for
   each tagged movie.
3. **Apply a quality floor:** 200+ votes, rating 6.0+, released 90+ days ago, has poster and overview, not
   adult.
4. **Score per person:** genre match 1, theme match 2, recommended from their movie 3.
5. **Fill 20 slots:** every "want to watch" movie from either person, then up to 10 that fit both, then
   alternate between each person's best. "Something like this" movies are not put in the deck.
6. **Next batch:** same ranking, minus everything already shown.

A build for two people takes under 20 API calls. In the example run it found about 90 candidates each, 20
in common, and produced two batches of 20 with no repeats.

**The weights and floor are starting guesses.** The example's first batch is heavy with famous films
(*The Godfather*, *Forrest Gump*) that most people have seen, because a weak one-genre overlap still counts
as "fits both" and ties break on popularity. The product spec should decide on:

- a "Seen it" answer, or a share of each batch for less famous films;
- whether a "want to watch" movie counts as that person's yes, or they swipe it like any other;
- the 90-day cut-off, which is a stand-in for "watchable at home".

## Limits, caching and attribution

- **Auth:** the v3 API accepts the *API Read Access Token* as a `Bearer` header
  ([docs](https://developer.themoviedb.org/docs/authentication-application)). For the Docker app, read it
  from `TMDB_API_READ_TOKEN` in a git-ignored env file. In Claude cloud threads a proxy adds the
  credential, so no token is needed there.
- **Rate limit:** about 40 requests a second, subject to change; back off on HTTP 429
  ([docs](https://developer.themoviedb.org/docs/rate-limiting)). Two people will not get near it.
- **Cost:** free for non-commercial use ([FAQ](https://developer.themoviedb.org/docs/faq)).
- **Attribution:** an About or Credits screen with an approved TMDB logo, less prominent than the app's own
  mark, and the line "This product uses the TMDB API but is not endorsed or certified by TMDB."
  ([FAQ](https://developer.themoviedb.org/docs/faq)). Watch-provider data must also credit JustWatch
  ([docs](https://developer.themoviedb.org/reference/movie-watch-providers)).
- **Caching:** keep nothing from TMDB longer than 6 months. TMDB's
  [terms page](https://www.themoviedb.org/api-terms-of-use) refuses automated fetching, so this limit, and a
  ban on using TMDB data to train AI or ML models, come from a
  [third party's summary](https://github.com/coltoneshaw/homedashboard/issues/476) of it. Worth a read by
  whoever holds the key.
- **This affects test data (F3):** saved responses are cached TMDB data. The samples here need to be
  re-captured or deleted by **30 June 2027**. For long-lived tests, use made-up movies in the TMDB shape.

## Re-running

```sh
TMDB_API_READ_TOKEN=... python3 docs/research/tmdb/capture.py
```

This rewrites the samples and fails if a field or behaviour the app relies on has changed. It needs live
access, so it is a manual check and should not be a merge gate.

## Sources

- [Discover movie](https://developer.themoviedb.org/reference/discover-movie)
- [Movie similar](https://developer.themoviedb.org/reference/movie-similar)
- [Append to response](https://developer.themoviedb.org/docs/append-to-response)
- [Image basics](https://developer.themoviedb.org/docs/image-basics)
- [FAQ](https://developer.themoviedb.org/docs/faq), [rate limiting](https://developer.themoviedb.org/docs/rate-limiting)
- Figures and behaviour: live requests on 2026-12-31
