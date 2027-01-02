# Test plan

How each rule is proved, for task S3 of the build plan. It goes with the [technical spec](technical-spec.md).

Every scenario in [`openspec/specs/`](../openspec/specs/), and in any change under `openspec/changes/`, has a row below. Each slice writes its rows as tests before its code, and sees them fail first ([0008](decisions/0008-quality-gates.md)). A test is named `<capability>: <Scenario>`, for example `results: Both send`, so the `spec` check added in F2 can match tests to scenarios.

## Levels

| Level | Tool | Runs against |
| --- | --- | --- |
| unit | Vitest | Pure functions, and the gateway with fake timers |
| api | Vitest | The server in-process with `app.request()`, an in-memory database, the fake TMDB and a fake clock |
| browser | Playwright, in its Docker image | The built app and the fake TMDB, with two Pixel contexts |
| manual | A person | The two real phones, in F4 and P8 |

A row with two levels has a test at each automated one.

## Test data and controls (F3)

- **Made-up movies** in TMDB's shape: enough to give every genre and theme several pages, plus the edge cases the rows name (no poster, no rating, long description, 50 votes, adult, unreleased). Posters are generated local images.
- **Fake TMDB:** serves those movies. A control route sets faults by path (429 with or without `Retry-After`, delay, 5xx, unreachable) and returns a timed log of requests.
- **Fixed inputs:** `FIXED_SEED`, the fake clock and short notice delays.
- **Plain HTTP:** one browser run loads the app by a non-`localhost` address.

No test uses the network or a TMDB token. A manual live check, `capture.py` from the [TMDB research](research/tmdb.md), confirms the fields and theme keyword ids the app relies on.

## Rules to tests

### session (P1)

From the [`session` spec](../openspec/specs/session/spec.md).

| Scenario | Level | What the test does |
| --- | --- | --- |
| Starting a session | api, browser | Start from an empty server; the view and lobby list Alex |
| Starting when one is already open | api | Second start without `replace` gets 409 with Alex's session; one open row |
| Returning on another night | browser | Reload with stored name and no session; no name field |
| Second phone joins | browser | Two contexts; both lobbies show both names without a reload |
| Third phone | api, browser | Third device gets 409 on join and is offered a new session |
| Third phone replaces the session | api, browser | Confirm replace; both old phones show the start screen with the message |
| Waiting for the second person | browser | QR image and address shown, start disabled; `start` refused by the API |
| Changing the batch size | browser | Sam picks 20; both show 20 |
| Either person starts | api, browser | Run once with each person starting |
| Phone locked part way through a batch | browser | Close the page on movie 4, open it again with the same cookie |
| App restarted on the computer | api, browser | Restart the server on the same database file, mid batch and while preparing |
| Answering while disconnected | browser | Block action requests, answer, unblock; one vote row, notice gone |
| One person starts over | api, browser | Both views return to start |
| Cancelling start over | browser | No request is sent |
| Session left overnight | api | Fake clock past 12 hours |

### app (P1)

From the [`app` spec](../openspec/specs/app/spec.md).

| Scenario | Level | What the test does |
| --- | --- | --- |
| Opening the app | browser, manual | Load by a non-localhost address; both real phones in F4 |
| Back with details open | browser, manual | `history.back()` closes the sheet; gesture on the phones |
| Back with nothing open | browser | Go back, go forward or reopen; same screen |
| Pulling down | browser, manual | Computed `overscroll-behavior`; drag on the phones |
| Reduced motion | browser | Emulate reduced motion; the card only changes opacity |
| Screen reader on a new movie | browser | The live region holds the new title |
| Opening About | browser | Logo and exact notice text |

### picking (P2)

From the [`picking` spec](../openspec/specs/picking/spec.md).

| Scenario | Level | What the test does |
| --- | --- | --- |
| Selecting and deselecting | browser | Tap Comedy, Heist, Comedy; count is 1 |
| Nothing picked | api, browser | Button disabled; `donePicking` refused |
| First person finishes | browser | Alex sees Sam is choosing and can change picks |
| Both finish | api, browser | Both show the same first movie |
| Picks stay private | api | Sam's view has `picksDone` and no picks of Alex |

### deck (P3)

From the [`deck` spec](../openspec/specs/deck/spec.md).

| Scenario | Level | What the test does |
| --- | --- | --- |
| Comparing phones | api, browser | Same ids in the same order in both views |
| Different picks | unit | `composeBatch`: 2 both and 4 each of 10; 4 and 8 each of 20 |
| Two genres from one person | unit | Fake movies with one and two of Sam's genres; Sam's own have both |
| Added movies use your own share | unit | Alex asks for 4: 2 both and 4 for Sam |
| Nothing in common | unit | Empty shared bucket: 5 and 5 |
| One person's movies run out | unit | Shared movies take their places, then the other person's |
| Too new or too little known | unit | Filter table with each limit just inside and just outside |
| Two sessions with the same picks | unit | Two seeds give different batches; one seed gives the same batch twice |
| Second batch | api | Intersection of batch 1 and 2 is empty |
| A few left | api | Fixture pool of 6 |
| None left | api, browser | Empty pool; both told, picks screen offered, session kept |

### swiping (P3)

From the [`swiping` spec](../openspec/specs/swiping/spec.md).

| Scenario | Level | What the test does |
| --- | --- | --- |
| Long description | browser | Longest fixture overview; poster box fully in view; "More" shown |
| Missing fact | browser | Fixture with no rating |
| Fast swiping never waits for a poster | browser | All ten asked for before the first card; then stop the fake TMDB and check each next card has its picture |
| A poster that is slow to load | browser | Hold one poster request; the first card appears after the wait |
| Swipe right | browser, manual | Pointer drag of half the width |
| Swipe left | browser, manual | Pointer drag of half the width |
| Short drag | browser | Slow drag of a tenth |
| Vertical drag | browser | Drag up and down; no action sent |
| First card | browser | Hint shown once, not after a reload |
| Answering with a button | browser | Tap Yes |
| Reading and closing | browser | Open, close; no action sent |
| Answering from the details | browser | Tap Yes in the sheet |
| Undo twice | api, browser | Three answers, two undos |
| After sending | api | `undo` and `answer` refused |
| Last movie | browser | Send button and undo |
| Waiting for the other person | browser | "Sam is on 7 of 10" |
| Early shared yes | api | Neither view says anything about a match |

### movie-service (P3)

From the [`movie-service` spec](../openspec/specs/movie-service/spec.md).

| Scenario | Level | What the test does |
| --- | --- | --- |
| Told to slow down | unit, api | 429 with `Retry-After`; fake TMDB log is empty until it passes |
| No wait time given | unit | Fake timers: gaps of about 1, 2, 4, 8, 8 s |
| Both phones ask at once | api | Two final `donePicking` or `nextBatch` together; each TMDB path asked once |
| Tapping try again repeatedly | api | Five `retry` actions during a slow fetch; no extra calls |
| Limited for a few seconds | api, browser | 5 s of 429; "still getting movies" after 2 s, then the batch with no tap |
| Unreachable, then back | api, browser | Down for a minute, then `retry`; same picks and Super Yes |
| Still limited | api | `Retry-After: 120`, then `retry`; log stays empty |
| Half the movies fetched | api | Fail after half the detail calls; no batch row, no "no more movies" |
| TMDB goes down mid batch | api, browser | Fake TMDB down; both send and see the result |
| Details not available | browser | Fail the details request; card and buttons stay |
| Poster does not load | browser | Abort the image request; title shown |

### results (P4)

From the [`results` spec](../openspec/specs/results/spec.md).

| Scenario | Level | What the test does |
| --- | --- | --- |
| Both send | browser | Second send updates both without a reload |
| No shared yes | api, browser | No list, both choices offered, no answers revealed |
| Both ready for the next batch | api, browser | Same new batch on both |
| One person changes picks | api, browser | Alex waits; the batch uses Sam's new picks |
| One match | unit, browser | Only the shared yes is listed |
| Looking at a match | browser | Open and close the details |
| Reloading on the list | browser | Same list |

### super-yes (P5)

From the [`super-yes` spec](../openspec/specs/super-yes/spec.md).

| Scenario | Level | What the test does |
| --- | --- | --- |
| Later batch | api, browser | Button disabled with the title; a second super refused |
| Confirming | browser | Confirm; next movie |
| Cancelling | browser | No action sent |
| Undoing a Super Yes | api, browser | Button available again |
| Super Yes and yes | unit, browser | Listed and flagged |
| Both Super Yes the same movie | unit | Both flags |
| Super Yes against a no | unit | Listed when there is another shared yes |
| Two Super Yeses on different movies | unit, api | No list; `no_match` |
| A shared yes arrives later | unit, api | List has all three |
| Other phone during the batch | api | Sam's view is the same as after a plain answer |
| One of each | unit | Order of the four kinds |

### movie-search (P6)

From the [`movie-search` spec](../openspec/specs/movie-search/spec.md).

| Scenario | Level | What the test does |
| --- | --- | --- |
| Two movies with one title | browser | Both shown with years |
| No results | browser | Says so |
| Movies only | api | `donePicking` accepted with only an added movie |
| Typing a title | browser | One request for the whole title |
| A late answer | browser | Delay the first response past the second |
| Search limited | api, browser | 429; busy shown, added movies kept, searches again after the wait |
| Changing a tag | api, browser | Only the new tag stored |
| Picking by movie alone | unit | Profile and candidates from one heist thriller |
| Both add the same movie | unit | Once in the batch |
| Five each | unit | Ten wanted fill the batch; suggestions start at batch 2 |
| Little known movie | unit, browser | 50 votes and no poster; placeholder |
| Picks changed after the first batch | api | New want in batch 2 |
| A sixth | api, browser | Refused with the limit message |
| Marked for the adder only | api, browser | `addedByMe` differs between views; both must answer |
| Only used as an example | unit | In no batch |
| The other person wants it | unit | In the first batch |

### more-batches (P7)

From the [`more-batches` spec](../openspec/specs/more-batches/spec.md).

| Scenario | Level | What the test does |
| --- | --- | --- |
| Both agree | api, browser | Same new batch |
| Both ask at once | api | One new batch row |
| Cancelled | api, browser | Both on the list |
| Declined | api, browser | Alex is told |
| More matches | unit, browser | Old entries kept, new one marked |
| No more matches | unit, browser | Unchanged list with the message |
| Deck runs out | api | Back on the list with "no more movies" |

### year-range

From the [`year-range` spec](../openspec/specs/year-range/spec.md).

| Scenario | Level | What the test does |
| --- | --- | --- |
| Any year to start with | api, browser | Start a session; both phones show "Any" at both ends |
| Set on one phone | browser | Alex picks 2000 and 2010; Sam's lists show them without a reload |
| Ends that would cross | api, browser | Set the earliest past the latest; both ends match |
| Changed after one person has finished | browser | Alex is done, Sam changes the range; Alex's screen shows it |
| Both ends set | api | Build with 2000 to 2010; check every card's year |
| One end open | api | Build from 2000; no card is older |
| Recommended movie outside the range | api | Recommendations hold a 1965 movie; no batch has it |
| Changed between batches | api | No match, change the range, next batch follows it |
| Wanted movie outside the range | api | Want a 1965 movie with 2000 to 2010; it is in the batch |
| Searching outside the range | api | Search with a range set; the 1965 movie is returned |

From the [`add-decade-pills` change](../openspec/changes/add-decade-pills/specs/year-range/spec.md), which replaces the rows above when built.

| Scenario | Level | What the test does |
| --- | --- | --- |
| Any year to start with | api, browser | Start a session; no pill is on, on both phones |
| Set on one phone | browser | Alex turns on the 1990s; Sam's pill shows it without a reload |
| Turned off again | api, browser | Turn a decade on and off; the choice is empty |
| Both tap at once | api | Each phone turns on a decade without seeing the other's; both are kept |
| Changed after one person has finished | browser | Alex is done, Sam changes the decades; Alex's screen shows it |
| One decade | api | Build with the 1990s; check every card's year |
| Decades apart | api | Build with the 1980s and 2010s; no card is from between them |
| Older movies | api | Build with "Older"; every card is from before 1950 |
| Recommended movie outside the range | api | Recommendations hold a 1965 movie; no batch has it |
| Changed between batches | api | No match, change the decades, next batch follows them |
| Wanted movie outside the range | api | Want a 1965 movie with the 2000s on; it is in the batch |
| Searching outside the range | api | Search with the 2000s on; the 1965 movie is returned |

### where-to-watch

From the [`where-to-watch` spec](../openspec/specs/where-to-watch/spec.md).

| Scenario | Level | What the test does |
| --- | --- | --- |
| Streaming and rental | api, browser | Open a listed movie; each service is named under its kind, copies left out |
| Listed nowhere | api, browser | A movie no Australian service offers says so |
| Could not be fetched | api, browser | TMDB fails the request; the details say unavailable, and reopening tries again |
| Credit shown | browser | "Data from JustWatch" is in the section |
| Preparing a batch | api | Prepare a batch; no request asks where to watch |
| Looking at a card while swiping | browser | The details have no such section and nothing is asked |

## Rules with no scenario of their own

These are parts of requirements that the scenarios above do not exercise. They are named `<capability>: <what is checked>`.

| Rule | Level | What the test does |
| --- | --- | --- |
| app: Every control has a name and a 48 pixel target | browser | axe and a size check on every screen |
| app: Results are announced | browser | The live region on each result screen |
| app: Logo is less prominent than the app's name | manual | Look at About |
| session: Batch size is fixed once started | api | `setBatchSize` after `start` refused |
| picking: Theme list | unit | The constants are the 20 themes and 19 genres |
| deck: Floor covers score, poster, description and adult titles | unit | The same filter table |
| swiping: Card facts and details content | browser | Year, runtime, rating, genres; director, cast, score, trailer link |
| movie-search: Remove an added movie | browser | Removed before finishing |
| movie-search: Want to watch at random positions | unit | Positions differ between seeds |
| movie-search: One character is not searched | browser | No request is sent |
| movie-service: The list stays usable while more are fetched | api, browser | With the fake TMDB down, `backToList` returns both to the list |
| A year is that of the first release, not the Australian one | api, unit | Movies whose two dates fall on different sides of the range |
| Recommendations that will be replaced do not cut a batch short | unit | The popular pages are seen and the recommendations are too new |
| where-to-watch: only someone in the session can ask, and only about a movie | api | Another phone, a bad id and a movie TMDB does not have are refused |
| Years change only while that person is picking, and only to years offered | api | Change after done; send a year, end or type the app does not offer |
| A database made before years could be chosen still opens | api | Drop the two columns, start again and set a range |

## Design system (D2)

The components and their [gallery](development.md#component-gallery) have no scenarios in `openspec/`, so their tests are named `design: <what is checked>`. The slices still write their own scenario tests against the real screens.

| Test | Level | Passes when |
| --- | --- | --- |
| design: Text is readable on every poster colour | unit | Every text and surface pair reaches 4.5:1 for all 360 hues at every saturation used |
| design: A poster's main colour is found | unit | The most common strong hue wins; dull, black and white pixels are ignored |
| design: A grey poster gets the house colour | unit | No strong colour gives the fixed fallback |
| design: Only a long or quick sideways drag answers | unit, browser | Each side of the 35% and 500 px a second limits, and a vertical drag |
| design: Card facts leave out what is missing | unit | No empty separators or placeholders |
| design: List badges say whose Super Yes it was | unit | Each of the four cases |
| design: Posters are asked for at the right sizes | unit | Card, list and colour-sample addresses |
| design: The gallery lists every component | browser | The index matches the stories the tests cover |
| design: Each component looks as it did | browser | One screenshot per gallery story |
| design: Each component is accessible | browser | axe, a name and a 48 pixel target for every control, no sideways scroll |
| design: The screen takes its colour from the poster | browser | Also from a poster on another address, as TMDB's are |
| design: Nothing is written over the poster | browser | The "You added this" mark sits below the poster |
| design: Fonts come from the app itself | browser | Both typefaces load, and nothing is asked of another host |
| design: Buttons answer and undo brings the card back | browser | Tap Yes, No, Undo |
| design: Super Yes asks first and is then used up | browser | Cancel changes nothing; confirming disables the button and names the movie |
| design: Details open and close without answering | browser | Same card afterwards |
| design: Reduced motion fades the card without moving it | browser | The leaving card does not move |
| app: Waiting for movies | browser | The popcorn animates, and changes only `transform` and `opacity` |
| app: Waiting for posters | browser | The same animation is still there once the movies have arrived |
| app: Waiting with reduced motion | browser | One animation runs, and it changes only `opacity` |

## Staying under TMDB's limits

Jack asked for this in particular. These go beyond the `movie-service` scenarios and test the [gateway](technical-spec.md#the-gateway) itself.

| Test | Level | Passes when |
| --- | --- | --- |
| tmdb: Start rate | unit | With 100 queued calls, no one-second window has more than 20 starts |
| tmdb: In progress | unit | Never more than 4 at once |
| tmdb: Retry-After in seconds or as a date | unit | Nothing starts before the time given |
| tmdb: Backoff | unit | Steps of 1, 2, 4, 8, 8 s within 20%, reset by a success |
| tmdb: One burst, one step | unit | Four refusals at once move the backoff one step |
| tmdb: Same request twice | unit | One call while in progress, none within 24 hours, a new one after |
| tmdb: Interactive during a pause | unit, api | Answers `busy` at once and sends nothing |
| tmdb: Server errors | unit | Background retries, interactive fails, the queue keeps moving |
| tmdb: Job gives up | api | After 10 minutes no more calls; `retry` starts again |
| tmdb: Cancelled work | api | Ending the session removes its queued calls |
| tmdb: One way in | unit | No code outside `server/tmdb` uses the TMDB address |
| tmdb: Health check | api | `/api/health` makes no TMDB call |
| tmdb: A whole night | browser | A three-batch journey against a fake limited to 40 a second sees no 429 |

## Optimistic updates

Jack asked for these too. They test the rules in [optimistic updates](technical-spec.md#optimistic-updates). "Slow" and "failed" are made by intercepting action requests in the browser.

| Test | Level | Passes when |
| --- | --- | --- |
| optimistic: Next card at once | browser | With a 3 s delay, the next card shows before any reply |
| optimistic: Push during a save | unit, browser | An unrelated view arrives and the answer does not flicker |
| optimistic: Push before the reply | unit | An action already in `lastSeq` is not applied again |
| optimistic: Old view | unit | A lower `rev` is ignored |
| optimistic: Failed save | browser | A 500 then success: the answer stays on screen and is stored once |
| optimistic: Refused save | browser | A 409 removes the answer and says so |
| optimistic: Fast undo | browser | With the first request slow, undo arrives second and no vote remains |
| optimistic: Reload with unsent answers | browser | Three answers saved between retries all arrive in order |
| optimistic: Offline then online | browser | Held, then delivered |
| optimistic: Duplicate delivery | api | The same `seq` twice, and a late one after an undo, change nothing |
| optimistic: Super Yes | browser | Shown at once, and given back if refused |
| optimistic: Send | browser | "Sending" at once, waiting screen only after the reply |
| optimistic: Own side only | unit | For any action, `partner`, `phase`, `list` and `batch.movies` are unchanged |
| optimistic: Ended session | browser | Pending actions are dropped without an error for each |

## Privacy between phones

| Test | Level | Passes when |
| --- | --- | --- |
| views: Nothing leaks | unit | Over many random sessions, a view holds none of the partner's picks, answers or Super Yes before the list |
| views: Another web page cannot act | api | A wrong `Origin` or content type is refused |

## Speed

The targets and which of them block a merge are in [0008](decisions/0008-quality-gates.md). Bundle size, layout shift, next poster decoded and state restored within 2 s block from the slice that first shows them (P1 or P3).

## What only a person can check

Both phones opening the app and scanning the QR code, how the drag feels, the back gesture and pull down on real Chrome, the logo's prominence, and the live TMDB check.
