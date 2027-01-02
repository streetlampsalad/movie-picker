# Choose years with decade pills

## Why

Jack's second test: toggling decades would be easier than two drop-down lists.

## What Changes

- The "From" and "To" lists become pills on the picking screen: 2020s, 2010s, 2000s, 1990s, 1980s,
  1970s, 1960s, 1950s and Older (before 1950).
- Any number can be on, next to each other or not. With none on, any year is suggested.
- The choice is still one setting for both people. Either can toggle a pill while still picking.
- Movies tagged "Want to watch" stay exempt, and search still finds any year.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `year-range`: decades toggled on and off replace a first and last year.

## Impact

Exact years, such as 2005 to 2012, can no longer be chosen. A range already set in an open session is
forgotten when the app is updated. Decades that are apart need more TMDB requests for a batch.
