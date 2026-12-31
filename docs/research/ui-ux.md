# R2: UI and UX research

Date: 2026-12-31. Task R2 of the build plan. This is research only. The sketches below show layout and
behaviour, not visual design, which belongs to D1 and D2.

## Summary

1. Use the pattern the category already uses: join, choose filters, swipe a shared deck, see matches.
2. Every swipe action also has a button. Only left (No) and right (Yes) are gestures.
3. Super Yes is a button with a confirm step. It is never a swipe.
4. Offer undo for the last swipe until the batch is sent.
5. Show the whole poster, uncropped, with title and a two-line blurb under it.
6. Details open in a scrollable sheet with a close button. Android Back closes it.
7. Reveal matches at the end of a batch, not in the middle of swiping.
8. Join with one tap when a session is already open. Use a QR code to get the second phone to the app.
9. Keep choices private until the shared list. While waiting, show only the other person's progress.

## What other apps do

I read store listings, product sites, help pages and comparison guides. I did not install or use the apps,
and the comparison guides are written by competing apps.

| App | Joining | Swiping and matching | Worth noting |
| --- | --- | --- | --- |
| [Match The Movie](https://matchthemovie.app/) | QR code or room code, no login | Shared deck, right or left. A celebration shows on every screen when all like a title | Filters for services, genres and runtime before swiping |
| [Match a Film](https://matchafilm.app/) | 6-character couple code | Right likes, left skips. Matches appear in real time on a shared list | Undo and keyboard shortcuts on desktop |
| [SwipeWatch](https://play.google.com/store/apps/details?id=com.kamilnowak.swipewatch&hl=en_IN) | PIN or QR code | Right, left, and up for "Watched" | Has a third swipe direction |
| [CineSwipe](https://play.google.com/store/apps/details?id=com.CineSwipe.cineswipe&hl=en_US) | 4-character code | Match when both like a title | |
| [MovieMatch](https://github.com/LukeChannings/moviematch/blob/main/README.markdown) (open source, for Plex) | Browser, self-hosted server | Right or left. Matches list ordered by number of yeses | Closest to our home-server setup |
| [MatchWatch](https://www.matchwatch.tv/nz/blog/how-matchwatch-works) | Invite code or email, account needed | Each person swipes their own deck into a shared watchlist | Heavier than we need |
| [Filmatic, Lights Down, others](https://lightsdown.app/guides/best-movie-night-apps/) | Link, code or QR | Some use a short shortlist and a vote instead of a deck | Lights Down has In, Maybe and Out |

Two things from outside the movie category:

- [Kahoot](https://support.kahoot.com/hc/articles/360039890713) offers a PIN, a link and a QR code that the
  phone camera can scan.
- [Tinder](https://www.help.tinder.com/hc/en-us/articles/115004493323-Rewind) has Rewind to undo the last
  swipe, and [Super Like](https://www.help.tinder.com/hc/articles/115004493543) is a blue star button.
  [Accidental Super Likes](https://www.yahoo.com/news/accidental-super-tinder-apos-most-153526142.html) have
  been blamed on fast swipes reading as swipe-up and on the star sitting beside the "no" button.

None of the pages I read described a Super Yes limited to one per session, so that rule needs our own design.

## Interaction rules

### Swiping

- Drag right for Yes, left for No. The card follows the finger and tilts slightly.
- A "YES" or "NO" stamp fades in as the card moves. Use words and an icon, not colour alone.
- Commit when the card passes about 35% of its width or is flicked quickly. Otherwise it springs back.
  These are starting values to tune on the two phones.
- No up or down swipes. Vertical movement is left for scrolling the details.
- Show a one-time hint on the first card, because
  [swipe gestures are easy to miss](https://www.nngroup.com/articles/contextual-swipe/).

### Buttons

Buttons are required, not optional. WCAG 2.2
[2.5.7 Dragging Movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements) asks for a way to
do any drag with a single tap, and 2.5.1 Pointer Gestures says the same for swipes.

- Order: **No**, **Super Yes**, **Yes**. No and Yes are large. Super Yes is smaller, different in shape, and
  spaced away from both. Undo is small and sits in the top bar.
- Android recommends targets of at least
  [48dp, 8dp apart](https://support.google.com/accessibility/android/answer/7101858). I suggest about 64px
  for No and Yes.

### Super Yes

- Tap the star, then confirm: "Use your one Super Yes on *Title*?"
- Once used, the button stays visible but disabled, labelled with the movie it went to.
- Undoing that swipe gives the Super Yes back, as long as the batch has not been sent.
- The other person does not see it until the shared list.

### Android and browser behaviour

Both phones are Android, so these matter if R3 picks a web app.

- **Back gesture.** It is a swipe inward from either screen edge. Native apps can
  [exclude areas from it](https://developer.android.com/develop/ui/views/touch-and-input/gestures/gesturenav);
  I found no way for a web page to do that. Keep the card at least 24px in from both edges and test on both
  phones.
- **Back button.** It should close the details sheet or a dialog, not leave the session.
- **Pull to refresh.** Turn it off with
  [`overscroll-behavior`](https://developer.chrome.com/blog/overscroll-behavior) on the page, and set
  `touch-action` on the card so a drag does not scroll.
- **Plain HTTP limits.** A page served as `http://192.168.x.x` is not a secure context, so
  [screen wake lock, Web Share, clipboard and service workers](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts/features_restricted_to_secure_contexts)
  are unavailable. That affects keeping the screen on while waiting and installing to the home screen.
  R3 should decide whether to serve HTTPS.

### Motion and accessibility

- Honour [`prefers-reduced-motion`](https://web.dev/articles/prefers-reduced-motion): fade the card instead
  of flying it off.
- Poster alt text is the movie title. Announce each new card and each result to screen readers.
- Keep text off the poster so contrast does not depend on the image.

## Screen by screen

`[ ]` is a button. "Alex" and "Sam" are placeholder names. Each phone asks for its owner's name once and
remembers it, so Super Yes can be labelled.

### 1. Start

**Pattern:** one main action. If a session is already open, offer to join it.
**Example:** this is simpler than the code entry in Match a Film and CineSwipe, and suits one household
server. If R3 wants more than one session at a time, fall back to a 4-character code.

```
  Movie night
                             (no open session:)
  [ Join Alex's session ]    [ Start a session ]
```

### 2. Lobby

**Pattern:** show who is in, and a QR code holding the app's address for the second phone.
**Example:** QR joining as in Match The Movie and Kahoot. The phone's own camera scans it, so the app needs no
scanner.

```
  Alex   ready
  Sam    waiting...
       [ QR code ]
  192.168.1.20:3000
  Batch size  [10] [20]
  [ Start ]   (enabled when both are in)
```

### 3. Genres and themes

**Pattern:** a grid of chips, multi-select, with a running count and a way to skip to movie search.
**Example:** the pre-swipe filters in Match The Movie.

```
  What are you in the mood for?
  (Comedy) (Thriller*) (Sci-fi*) (Drama)
  (Heist)  (Based on a true story) ...
  [ Or pick movies you like ]
  2 picked            [ Done ]
```

### 4. Movie search and tagging

**Pattern:** search field, results with a small poster, and two buttons per result, so tagging takes one tap.
**Example:** no reference app found with this exact pair of tags, so the sketch is the example.

```
  [ Search: arrival            ]
  [img] Arrival (2016)
        [ Watch this ] [ More like this ]
  Added
  [img] Heat (1995)   Watch this      [x]
  2 added             [ Done ]
```

### 5. Waiting for the other person to pick

**Pattern:** say who you are waiting for and what they are doing, with a way back to edit.
**Example:** a lobby wait as in party games. Never a bare spinner.

```
  Your picks are in.
  Sam is choosing genres...
  [ Change my picks ]
```

### 6. Swipe card

**Pattern:** one card, whole poster, title, one line of facts, two-line blurb, buttons below.
**Example:** the swipe deck in Match The Movie and MovieMatch, with Tinder-style buttons under the card.

```
  3 of 10                    [ Undo ]
  +------------------------------+
  |                              |
  |       poster (2:3)           |
  |                              |
  +------------------------------+
  Title (two lines at most)
  2016 · 1h 56m · M · Sci-fi
  Blurb, two lines, then...   More
     ( X No )  (*)  ( Yes ♥ )
```

Why this layout, using 60 popular movies (500+ votes) from TMDB on 2026-12-31:

- Overviews had a median of 280 characters and a maximum of 523, so the card must truncate them.
- Titles reached 49 characters, so allow two lines.
- All 60 had a runtime and a tagline, and 59 had an Australian rating. Taglines (median 26 characters) are an
  alternative blurb for D1 to try, though they often say little about the plot. Hide any missing fact.

The poster takes whatever height is left after the text and buttons, and is never cropped. Posters are 2:3 and
usually carry their own title art, which a full-screen crop would cut. Request `w780` for the card and
`w185` or `w342` for lists, and preload the next two or three.
(TMDB's configuration call lists these sizes; see [image basics](https://developer.themoviedb.org/docs/image-basics).)

### 7. Movie details

**Pattern:** tap the card or "More" to open a tall, scrollable sheet. It has a close button, closes on Back,
and keeps No, Super Yes and Yes at the bottom.
**Example:** [NN/g bottom sheet guidance](https://www.nngroup.com/articles/bottom-sheet/): visible close
button, support Back, do not stack sheets, keep the content short.

```
  [ x ]                      Title
  Full overview
  Director · top cast
  TMDB score · genres
  [ Watch trailer ]
     ( X No )  (*)  ( Yes ♥ )
```

### 8. Super Yes

**Pattern:** a confirm dialog, then a distinct animation on the card.
**Example:** Tinder's star button, plus a confirm step because ours is once per session.

```
  Use your one Super Yes on "Arrival"?
  It goes on the final list even if Sam says no.
  [ Cancel ]        [ Super Yes ]
```

### 9. Batch finished

**Pattern:** a "send" step that keeps undo available, then the other person's progress and nothing about
their choices.
**Example:** no reference app found. MatchWatch nudges people who have not swiped, but we are on the same sofa.

```
  That's all 10.
  [ Undo last ]   [ Send my picks ]
  -- after sending --
  Sam is on 7 of 10
```

### 10. No shared yes yet

**Pattern:** a short, friendly screen that moves on to the next batch. It reveals no individual picks.
**Example:** no reference app found. This follows the brief's batch rule.

```
  No match yet.
  [ Next 10 movies ]
  [ Change our genres ]
```

### 11. Shared list

**Pattern:** a short celebration, then a ranked list. Tap a movie for details.
**Example:** the match celebration in Match The Movie and the shared list in Match a Film.

```
  You matched!
  [img] Arrival      Both Super Yes
  [img] Heat         Yes + Sam's Super Yes
  [img] Paddington   Both said yes
  Super Yes picks
  [img] Alien        Alex's Super Yes
  [ Find more ]      [ Done ]
```

Order: both Super Yes, one Super Yes and one yes, both yes, then Super Yes only. The list appears only when at
least one movie has a yes or Super Yes from both people.

### 12. Another batch

**Pattern:** either person taps "Find more" and the other gets a prompt to join. The list is kept and grows.
**Example:** no reference app found. This follows the brief.

```
  Alex wants to keep looking.
  [ Keep looking ]   [ Stay on the list ]
```

### 13. Interruptions

**Pattern:** a phone that sleeps or reloads returns to the same card. Show a small "Reconnecting..." banner.
If the movie service fails or the deck runs out, say what happened and offer one action.

```
  [ Reconnecting... ]
  --
  No more movies for these genres.
  [ Widen our genres ]
```

### 14. About

TMDB requires this notice and an approved logo, less prominent than our own, in an About or Credits section:
"This product uses the TMDB API but is not endorsed or certified by TMDB."
([TMDB FAQ](https://developer.themoviedb.org/docs/faq))

## Components for the design system (D1, D2)

Movie card, swipe deck with stamps, decision buttons, Super Yes confirm dialog, details sheet, genre chip,
search result with tag buttons, match list row with badges, partner status line, waiting and empty states,
banner, and the QR join panel. A dark theme suits posters and evening use; D1 should confirm.

## Choices for the product spec (S2)

Each has a proposed default. None is decided.

| Question | Proposed default | Alternative |
| --- | --- | --- |
| When are matches shown? | At the end of a batch | A pop-up the moment both say yes |
| Batch size | 10, with 20 selectable in the lobby | Fixed at one size |
| Does the person who tagged "Watch this" swipe it again? | Yes, with a "You added this" mark only they see | Count it as their yes automatically |
| How does the second phone join? | One-tap join of the open session | A room code each time |
| A "Seen it" or "Maybe" choice? | Not in the first version | Add as a third button |

One developer's [test with simulated couples](https://dev.to/kiswipe_1dc62608d8f9401ff/couples-almost-never-both-love-the-same-movie-so-i-stopped-asking-them-to-2j63)
found that a fixed deck of popular titles often produced no match, and that building the deck from both
people's answers helped a lot. The couples were simulated by a language model, so treat it as a hint. It
supports building the deck from both sets of picks (R1) and watching the match rate in the movie night trial (P8).

## Not covered

- No hands-on use of other apps. [Match The Movie](https://matchthemovie.app/) and
  [Match a Film](https://matchafilm.app/) run on the web if you want to feel the flow on your own phones.
- Gesture thresholds, the 24px edge inset and layout heights are not yet tested on a device.
