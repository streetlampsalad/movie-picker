# Choose a range of release years

## Why

Jack's first test night: when they want something from 2000 to 2010, a movie from 1965 is no help.

## What Changes

- The picking screen gets two lists, "From" and "To", each offering "Any" or a year. Both start at
  "Any".
- The range is one setting for the session. Either person can change it while still picking, and both
  phones show it.
- Suggestions come only from inside the range. Movies a person tagged "Want to watch" are exempt, and
  search still finds any year.
- A changed range applies to the next batch. As with picks, it can be changed before the first batch
  and after a batch with no match, but not once there is a shared list.

## Capabilities

### New Capabilities

- `year-range`: limiting suggestions to the years the two people want.

### Modified Capabilities

None.

## Impact

A new design system component for the two lists, two new database columns (added to an existing
database on start) and a date filter when a batch is built. The change to how batches are balanced
between the two people also edits the batch builder, so whichever is built second takes in the first.
