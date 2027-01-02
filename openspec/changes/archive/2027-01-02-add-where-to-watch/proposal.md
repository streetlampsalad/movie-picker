# Show where to watch a matched movie

## Why

Once the two people have a shared list and are choosing from it, they want to know where they can
watch a movie. Jack asked for this as extra information at the end. It must not drive suggestions.

## What Changes

- Opening a movie on the shared list also shows where to watch it in Australia: services that stream
  it (subscription or free), then places to rent or buy it.
- A link opens TMDB's page for the movie's options, and the data is credited to JustWatch.
- Nothing changes before the shared list. Suggestions, batches and swiping ignore streaming services.

## Choices to approve

- **Where it shows.** Inside a movie's details on the shared list, so the app needs no new "we picked
  this one" step. The alternatives are to also name services on every movie in the list, or to add a
  final screen where one movie is chosen.
- **Small defaults.** Each service shows its logo and name. Add-on channel and "with ads" copies of a
  service already named are left out.

## Capabilities

### New Capabilities

- `where-to-watch`: telling the two people where a listed movie can be watched.

### Modified Capabilities

None.

## Impact

One more TMDB request when a movie on the list is opened, fetched fresh at most once a day. The
details sheet gains a section. The product spec stops listing "where to stream" as out of scope for
showing; filtering by it stays out. The data can be out of date, and TMDB links to its own page, not
straight into a streaming app.
