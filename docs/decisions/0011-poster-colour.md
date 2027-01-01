# 0011: The phone takes each screen's colour from the poster

Status: Accepted by Jack on 1 January 2027 (UTC).

## Context

In the chosen look every screen takes its colour from the movie on it. The technical spec did not say where that colour comes from. Text must stay readable whatever the poster is.

## Decision

- The phone reads it. It draws TMDB's smallest poster (`w92`) to a canvas and takes the most common strong hue, ignoring dull, black and white pixels. TMDB's image server allows this (`Access-Control-Allow-Origin: *`, checked 1 January 2027 UTC).
- Only the hue and saturation come from the poster. Saturation is held between 35% and 70%, and the lightness is fixed by the design.
- A colour that would still be too light is darkened until its relative luminance is at most 0.085. Yellows and greens are affected; blues, reds and purples are drawn as designed.
- A screen with no poster, a grey poster or one that cannot be read uses a house indigo.

A unit test checks every text and surface pair against 4.5:1 for all 360 hues and every saturation, so readability does not depend on which posters turn up.

## Not chosen

| Option | Why not |
| --- | --- |
| The server works it out while preparing a batch | It would need to download every poster and an image decoding library, and would slow the batch. The phone loads the picture anyway |
| A fixed lightness for every hue | White on a yellow of the designed lightness is about 4:1, and the gold details line about 3:1. Both fail |
| A darkening layer over the whole screen | It would dull every poster's colour to fix the few light ones |

## What follows

- Warm and yellow posters give a deeper shade than in the D1 mock-up.
- Both phones read the same small file, so they get the same colour.
- The colour of the next card is read ahead. A card never waits for it.
