# Movie Picker

An app for two people to pick a movie together, each on their own phone. It runs in one Docker container on a computer at home.

## Where things are said

- What it does: [product spec](docs/product-spec.md) and `openspec/`.
- How it is built and tested: [technical spec](docs/technical-spec.md), [test plan](docs/test-plan.md), [decision records](docs/decisions/README.md).
- Folder layout and commands: [development](docs/development.md).

## Before you say you are done

Run `scripts/check.sh`. It needs only Docker and git, and CI runs the same script. In a cloud session, start Docker first with `dockerd >/tmp/dockerd.log 2>&1 &`.

Look at what you built: `scripts/check.sh browser` leaves screenshots of failures in `test-results/`. For a deliberate change of appearance, run `scripts/check.sh update-screenshots`, open the new images, and say why they changed in the pull request.

## Building from a spec

1. A change in behaviour starts in `openspec/changes/`, and Jack approves it before it is built.
2. Write the tests in the [test plan](docs/test-plan.md) first, named `<capability>: <Scenario>`, and see them fail.
3. Write the code.
4. The pull request that finishes a change also archives it: `openspec archive <change>`, then give the new spec a real `Purpose`.

## Rules

- Tests never use the network or a TMDB token. Use the fake TMDB in `test/support/`.
- No skipped or focused tests. Loosening or removing a check needs Jack's yes.
- Screens are built from the components in `src/web/design/`, and colours come from its tokens. See the [component gallery](docs/development.md#component-gallery).
- The repository is public. Never commit `.env`, a token, or personal details.
- Say in the pull request if it changes workflows, check scripts, test settings or screenshot baselines.

## Merging

Merge only with `scripts/merge.sh <number>`. It requires every check, including the `CodeQL` result, to pass on the latest commit, and the branch to be up to date with `main`. GitHub does not enforce the CodeQL result itself. Before merging, read that result and any code scanning comments on the pull request, and fix or explain each alert, minor ones included.

Never merge a pull request from a fork without Jack's yes.
