# Continuous integration

Every pull request gets eleven check runs. A pull request is ready to merge when all eleven pass.

| Check | What it does | Run it locally |
| --- | --- | --- |
| `docs` | Lints Markdown and checks links between files | `scripts/check.sh docs` |
| `workflows` | Lints the GitHub Actions files | `scripts/check.sh workflows` |
| `secrets` | Scans the git history for committed secrets | `scripts/check.sh secrets` |
| `claude-review` | Claude Code reviews the diff and fails on a blocking finding | Runs in GitHub only |
| `codeql` | GitHub's code scanner reads the code and the workflows | Runs in GitHub only |
| `CodeQL` | GitHub's verdict on that scan: fails on a new error, or a new security alert rated high or critical | Runs in GitHub only |
| `spec` | Validates the OpenSpec files and finds a test for every built scenario | `scripts/check.sh spec` |
| `static` | Checks formatting, lint, types and raw colours | `scripts/check.sh static` |
| `unit` | Runs the unit and API tests with no network, failing on a skipped test or under 80% line coverage of `src/server/` and `src/shared/` | `scripts/check.sh unit` |
| `browser` | Runs two-phone browser tests, an accessibility scan and screenshots | `scripts/check.sh browser` |
| `build` | Builds the image, checks the JavaScript budget, starts it and waits for its health check | `scripts/check.sh build` |

All but `claude-review`, `codeql` and `CodeQL` run in Docker, with the same pinned images locally and in CI. `scripts/check.sh` with no argument runs all eight of those. A failed `browser` job uploads its screenshots and diffs as an artifact.

## What GitHub enforces

The "Protect main" ruleset requires nine of these checks by name. It does not require `codeql` or `CodeQL`, and it has no code scanning rule. So `scripts/merge.sh` is what stops a merge on them: merge with it, not with the merge button or the API.

A `CodeQL` pass can still come with minor alerts. Before merging, read its result and any code scanning comments on the pull request, and fix or explain each one.

## Waiting for results

Wait for these eleven check runs by name, as `scripts/merge.sh` does. Other apps installed on the repository add check suites that can stay queued, so do not wait for every suite.

## Claude review setup

The review needs one repository secret, `CLAUDE_CODE_OAUTH_TOKEN`, which uses a Claude Pro or Max subscription.

1. In a terminal with Claude Code installed, run `claude setup-token` and sign in.
2. Open [New repository secret](https://github.com/streetlampsalad/movie-picker/settings/secrets/actions/new).
3. Name it `CLAUDE_CODE_OAUTH_TOKEN`, paste the token as the value, and save.

To bill an API key instead, save it as `ANTHROPIC_API_KEY` and swap the `claude_code_oauth_token` input in `.github/workflows/claude-review.yml` for `anthropic_api_key`.

## Pull requests from forks

Forks get no secrets, so `claude-review` fails on them. A fork can also change the workflow files its own pull request runs, so a green check there proves little. Agents never merge a fork pull request without the repository owner's approval.

## Adding a check

Add a case to `scripts/check.sh`, a job with the same name to `.github/workflows/ci.yml`, and the name to `scripts/merge.sh`. Keep jobs free of path filters, so a check is never missing from a pull request. The repository owner then decides whether to add the name to the "Protect main" ruleset.
