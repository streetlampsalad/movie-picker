# 0008: One check script, named merge gates and speed targets

Status: Accepted by Jack on 31 December 2026 (UTC).

## Context

Agents may merge pull requests once every quality gate passes, so the gates must be things a machine can decide.

## Decision

`scripts/check.sh` runs the same checks on Jack's computer, in a cloud thread and in GitHub Actions. It needs only Docker and git.

| Check | Passes when | Added |
| --- | --- | --- |
| `docs`, `workflows`, `secrets` | Markdown, links and workflow files are clean, and no secret is found | Pull request 4 |
| `claude-review` | A Claude review finds nothing blocking | Pull request 4 |
| `spec` | Specs validate and every scenario has a test | F1, F2 |
| `static` | Formatting, lint (no raw colours outside design tokens) and types pass | F2 |
| `unit` | Unit and API tests pass offline, none skipped | F2, F3 |
| `browser` | Two-phone journeys, screenshots, accessibility and blocking speed targets pass | F2, D2 |
| `build` | The image builds, starts, answers its health check and is within budget | F1, F2 |

How agents check their work:

- Fixed inputs: saved responses, made-up movies, local posters and a seeded shuffle.
- Browser tests and screenshots run only in the official Playwright image, at a pinned version, with `threshold: 0`.
- A new test is seen to fail before the code is written.
- Agents open the running app and look at screenshots.

Merge rules:

- Every required check has passed on the exact commit being merged, and the branch is up to date with `main`. A missing or skipped check is a failure.
- The "Protect main" ruleset enforces pull requests and the first four checks. Each later check is added to it when its job exists.
- Pull requests from forks are not merged without Jack's yes.
- Loosening or removing a gate needs Jack's yes. Adding or tightening one does not.

## Speed targets

| Target | Limit | Gate |
| --- | --- | --- |
| Initial JavaScript, gzip | 180 KB | Blocks |
| Cumulative Layout Shift | 0.1 | Blocks |
| Next poster already decoded when its card appears | Every swipe | Blocks |
| State restored after reconnecting | 2 s | Blocks |
| Largest Contentful Paint, throttled mobile | 2.0 s | Warns |
| Interaction to Next Paint, 4x CPU slowdown | 200 ms | Warns |
| Match or batch change reaches the other phone, 95th percentile | 500 ms | Warns |
| Vote request answered, 95th percentile | 100 ms | Warns |
| Batch of 20 ready, saved responses (3 s with live TMDB, checked by hand) | 500 ms | Warns |
| Dragging a card has no visible stutter | Both real phones | Manual |

Warnings are reviewed after two weeks of runs, because shared build machines vary.

Source: [agentic workflow report](../research/agentic-workflow.md), with targets from the [architecture report](../research/r3-architecture-and-performance.md#speed-targets).
