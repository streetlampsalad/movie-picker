# Loading animation

Date: 2027-01-02. How to show a looping movie themed animation while movies are fetched. Research only:
nothing is built into the app yet.

## Summary

1. Draw it for the app and animate it with CSS, moving only `transform` and `opacity`.
2. Do not add a Lottie or Rive player. Both cost download size, and the usual Lottie player froze in our
   test when the page was busy.
3. Three options are drawn: popcorn, film reel and clapperboard. Jack picks one
   ([comparison page](https://claude.ai/artifact/J56ai86yiDdSwFnj5DG5S5), private to Jack).
4. Popcorn is the suggestion: it reads as "movie night" at a glance and moves the most.

## Why performance matters on this screen

The screen is up while the server builds a batch (about 2 s against real TMDB in one trial) and then
while the phone loads the posters. Decoding posters and drawing React updates use the page's main thread.
An animation that also needs that thread stutters. Browsers can run changes to `transform` and `opacity`
on a separate compositor thread
([web.dev](https://web.dev/articles/animations-overview),
[Chrome](https://github.com/GoogleChrome/developer.chrome.com/blob/main/site/en/blog/hardware-accelerated-animations/index.md)).

It must also show at once. A player that is still downloading when the movies arrive shows nothing.

## Measured

Headless Chromium in the cloud, CPU slowed four times, on 2027-01-02. This is not a real phone.
"Frames while busy" counts the different pictures per second while a script held the main thread for 2 s.

| Approach | Frames while busy | Main thread use | Extra download, gzipped |
| --- | --- | --- | --- |
| CSS (popcorn, film reel) | 60 | about 1 ms a second | under 1 KB |
| CSS (clapperboard, which pauses between claps) | 45 | about 1 ms a second | under 1 KB |
| Motion, already in the app (a rotation) | 60 | about 1 ms a second | none |
| `lottie-web` 5.13 light, SVG (a reel) | 0, frozen | about 99 ms a second | 45 KB |
| `dotlottie-web` 0.86 in a worker (the same reel) | 60 | about 11 ms a second | about 530 KB |

The app's budget for the JavaScript a phone downloads first is 180 KB
([0008](../decisions/0008-quality-gates.md)). A player could be loaded only when needed, but then the
first loading screen might finish before it appears.

## Choices

- **CSS (suggested).** Nothing to add, takes colours from the design tokens, and the art is ours.
  The limit is that it suits simple shapes. Detailed character animation is hard to draw this way.
- **Motion.** Also smooth. It adds nothing here, because a loop with no gestures or state needs no
  JavaScript. It stays the tool for the swipe cards.
- **Lottie.** Good when a designer supplies the art. If Jack wants a ready-made one, use
  [`dotlottie-web` in a worker](https://www.npmjs.com/package/@lottiefiles/dotlottie-web), not
  `lottie-web`. Its WebAssembly file comes from a public CDN unless the app serves it and sets
  `setWasmUrl`.
- **Rive.** Its runtime is about 500 KB gzipped, and files exported on the free plan show a Rive splash
  screen ([pricing](https://rive.app/pricing)).
- **GIF or video.** Fixed colours, and reduced motion needs a second, still file. Not measured.

## Licences

The repository is public, so any ready-made file is redistributed with it. Free animations on LottieFiles
fall under the Lottie Simple License: credit is not required, and a shared copy stays under that licence
([LottieFiles](https://help.lottiefiles.com/animation-licensing-basics-)). Check each file's own page
before adding it. The three drawn options need no licence. A starting point for ready-made ones is
[LottieFiles popcorn](https://lottiefiles.com/free-animations/pop-corn).

## If it is built

- A component in `src/web/design/` with a gallery story, used by `PreparingScreen`. New colours (popcorn
  red and cream) become tokens.
- The art is hidden from screen readers. The heading and `role="status"` text stay as the loading state,
  including when TMDB is busy.
- Under `prefers-reduced-motion` nothing moves. The picture fades gently, so it still looks busy.
- The same animation should stay on screen from the server's fetch to the posters being ready. That
  needs one `PreparingScreen` to stay mounted across both, which is part of the separate fix for the
  flickering loading screen. Without it the animation restarts part way.
- Do not hold the screen longer so that the animation can be seen.
- Screenshot tests hold an endless CSS animation at its first frame, so that frame should look right.
- Check it on both Android phones. The numbers above are from a cloud machine.
