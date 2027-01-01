# 0012: The app serves its own fonts

Status: Accepted by Jack on 1 January 2027 (UTC).

## Context

The chosen look uses Oswald for titles and Plus Jakarta Sans for everything else. The mock-up loaded them from Google Fonts. The app runs at home.

## Decision

Both fonts are npm packages from [Fontsource](https://fontsource.org/), built into the app and served by it. Both are under the SIL Open Font License, which allows this.

## Why

- The app looks right when the internet is slow or down.
- Phones ask no other company for anything but posters.
- Tests run with no network and take the same screenshots every time.

## What follows

- A phone downloads only the alphabets its words use, about 40 KB for English, once. The JavaScript budget is not affected.
- A title in another script, such as Japanese, uses the phone's own font.
