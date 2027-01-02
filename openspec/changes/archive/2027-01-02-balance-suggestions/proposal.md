# Balance suggestions between the two people

**Status: approved by Jack on 2 January 2027 and built.**

## Why

In Jack's first movie night one person picked Fantasy and Science Fiction, the other Romance and
Comedy, and the batches of 10 leaned heavily to the first. Running those picks against real TMDB
(20 batches of 10) showed the same:

| Per batch of 10, on average | Today | Proposed |
| --- | --- | --- |
| Fantasy or science fiction | 7.3 | 6.0 |
| Romance | 2.5 | 5.3 |
| Romantic comedy | 1.3 | 5.3 |

Two things cause it:

- Half of every batch matches both people, and needs only one genre from each. That half is mostly
  fantasy and science fiction films that TMDB also tags as comedy.
- Romance and Comedy count as "either". Comedy is far more common, so romance hardly appears.

## What Changes

- One place in five goes to movies that match both people (2 of 10, 4 of 20), instead of half.
- The other places are shared equally between the two people.
- A movie with two of a person's genres ranks above a movie with one.
- A "Want to watch" movie counts toward the share of the person who added it.

## Trade-offs

- Fewer movies in a batch match both people, so a first batch may end without a match more often.
  How much more often has not been measured.
- The third rule applies to everyone, so Fantasy with Science Fiction favours movies that are both.
  Some of those are less well known.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `deck`: how a batch is shared between the two people.

## Impact

Changes the deck builder, the composition section of
[the technical spec](../../../../docs/technical-spec.md) and rows in
[the test plan](../../../../docs/test-plan.md). No new screens or stored data.
