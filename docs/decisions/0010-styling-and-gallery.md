# 0010: CSS Modules with design tokens, and a gallery page in the app

Status: Accepted by Jack on 1 January 2027 (UTC).

## Context

The [research](../research/) did not choose how to style the app or how to show components on their own. Jack picked the look in task D1: each screen takes its colour from the movie's poster, with centred capital titles and gold details. Agents need to check every component on a phone-sized screen.

## Decision

- Plain CSS, one [CSS Module](https://github.com/css-modules/css-modules) beside each component. Vite builds these with nothing added.
- All values that shape the look are custom properties in `src/web/design/tokens.css`. The few that code needs are in `tokens.ts`. The colour check allows colours only in those two files.
- The gallery is a second page of the same app, `gallery.html`, with one story to a screen. The browser tests screenshot and scan every story.
- Dialogs and sheets use the browser's `<dialog>`.

## Not chosen

| Option | Why not |
| --- | --- |
| Tailwind | Another build step and vocabulary, for about a dozen components |
| A component library, such as MUI or Radix | Its look would have to be undone, and it adds to the download |
| Storybook or Ladle | A large dependency with its own build. One page gives the same screenshots, and opens on a phone from the running app |

## What follows

- The gallery ships in the image, at `/gallery.html` beside the app. It holds only made-up movies and does nothing to a session.
- A new component gets a story, a screenshot and an accessibility scan in the same pull request.
