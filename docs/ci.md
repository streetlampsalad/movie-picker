# Continuous integration

Every pull request runs four checks. A pull request is ready to merge when all four pass.

| Check | What it does | Run it locally |
| --- | --- | --- |
| `docs` | Lints Markdown and checks links between files | `scripts/check.sh docs` |
| `workflows` | Lints the GitHub Actions files | `scripts/check.sh workflows` |
| `secrets` | Scans the git history for committed secrets | `scripts/check.sh secrets` |
| `claude-review` | Claude Code reviews the diff and fails on a blocking finding | Runs in GitHub only |

The first three run in Docker, with the same pinned images locally and in CI. `scripts/check.sh` with no argument runs all three.

## Waiting for results

Wait for these four check runs by name. Other apps installed on the repository add check suites that can stay queued, so do not wait for every suite.

## Claude review setup

The review needs one repository secret, `CLAUDE_CODE_OAUTH_TOKEN`, which uses a Claude Pro or Max subscription.

1. In a terminal with Claude Code installed, run `claude setup-token` and sign in.
2. Open [New repository secret](https://github.com/streetlampsalad/movie-picker/settings/secrets/actions/new).
3. Name it `CLAUDE_CODE_OAUTH_TOKEN`, paste the token as the value, and save.

To bill an API key instead, save it as `ANTHROPIC_API_KEY` and swap the `claude_code_oauth_token` input in `.github/workflows/claude-review.yml` for `anthropic_api_key`.

## Pull requests from forks

Forks get no secrets, so `claude-review` fails on them. A fork can also change the workflow files its own pull request runs, so a green check there proves little. Agents never merge a fork pull request without the repository owner's approval.

## Adding app checks

Once there is app code, add its checks (static analysis, spec validation, unit tests, browser tests, build) as new cases in `scripts/check.sh` and matching jobs in `.github/workflows/ci.yml`. Keep jobs free of path filters, so a check is never missing from a pull request.
