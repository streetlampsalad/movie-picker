# Product spec

What Movie Picker does, for task S2 of the build plan. **Status: approved by Jack on 31 December 2026 (UTC), including choices C1 to C11.**

The choice of release years was added after the first test night. The detailed rules, each with scenarios that become tests, are in [`openspec/specs/`](../openspec/specs/). This page covers how it fits together and the choices made.

## Where each rule comes from

Every requirement ends with a `Source:` line.

| Source | Meaning |
| --- | --- |
| Brief, Jack's answers, Jack's request, build plan | Asked for by Jack |
| C1 to C11 | Proposed by the agent and approved by Jack, listed below |
| Small default | A detail filled in by the agent. Change any of them by saying so |
| TMDB terms | Required for using TMDB |

## How a session goes

1. Alex starts a session. Sam joins it from the second phone.
2. Each picks genres and themes, or names movies. Either can limit the release years, for both.
3. Both phones get the same batch of 10 or 20 movies. Each person says yes or no, and has one Super Yes for the session.
4. When both have sent their answers, the app looks for a shared yes: a movie both said yes or Super Yes to.
5. With none, another batch follows. With at least one, both phones show the list.
6. From the list, the two can agree to find more.

Opening a movie on the list also shows where to watch it in Australia, from JustWatch. It is there to help choose, and never changes what is suggested.

## When TMDB is busy or down

The app stays under TMDB's rate limit and waits when told to. A short delay keeps showing "getting movies" and sorts itself out. After 30 seconds it says what is wrong and offers to try again, without losing anything. You can still finish the current batch and use the shared list.

## Approved choices

| # | Choice | Alternative not taken |
| --- | --- | --- |
| C1 | Matches show when both finish a batch. Until then answers are private | Pop up as soon as both say yes |
| C2 | Yes and No buttons as well as swipes, undo within the batch, and a send step at the end | Swipe only, with each answer final |
| C3 | Super Yes is a button with a confirm step, and the other person sees it only on the list | Swipe up, no confirm, or shown at once |
| C4 | The whole poster is shown, never cropped | Fill the screen with a cropped image |
| C5 | No "Seen it" button. Among equally good matches, pick at random instead of by popularity | Add a "Seen it" button |
| C6 | Batches of 10, with 20 selectable before starting | Start at 20, or offer only one size |
| C7 | "Want to watch" movies are in the first batch (or the next, if added later) and you still answer them. At most 5 each, so two full lists fill a batch of 10 | Count as your yes already, or have no limit |
| C8 | "Something like this" movies only guide the suggestions | Also appear in the batch |
| C9 | Suggest only movies with 200+ votes, a score of 6.0+ and at least 90 days old. "Want to watch" ignores this | Looser or stricter limits |
| C10 | One session at a time, joined with one tap, with a QR code to open the app | A room code each time |
| C11 | A session survives a locked phone and ends after 12 quiet hours. Next and extra batches need both people | Either person can move both on |

C5 has no "Seen it" button because the first version remembers nothing between sessions, so it would do the same as No.

## Not in the first version

- Accounts, or remembering movies between sessions.
- More than two people, or use away from home.
- Suggesting only what can be streamed.
- Choosing the final movie in the app. You pick from the list together.
- Keeping the screen on, working offline, or a full home-screen install. Jack chose plain HTTP for now, to revisit after the movie night trial.

## Changing a rule

Change the requirement in the change folder and its `Source:` line, then check the structure with `openspec validate --all --strict`. A change to how the app behaves needs Jack's yes.
