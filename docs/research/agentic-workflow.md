# R4: Agentic development workflow

Research date: 31 December 2026 (UTC). Status: recommendation, awaiting approval in S1. No app code was
written.

## Recommendation

- **Specs:** use [OpenSpec](https://github.com/Fission-AI/OpenSpec). Specs live in the repository, each rule
  has testable scenarios, and a command checks their structure.
- **Self-validation:** one script, `scripts/check.sh`, runs the same checks locally, in a cloud thread and in
  GitHub Actions. It needs only Docker and git. An agent is not done until it passes.
- **Merging:** an agent merges only when every named check passed on the exact commit being merged. A Claude
  review is one of those checks.
- **One step to take:** GitHub is not enforcing any of this yet. It now can, at no cost. See
  [Getting GitHub to enforce the gates](#getting-github-to-enforce-the-gates).

## How specs are written and tracked

```text
openspec/
  specs/<area>/spec.md          what the app does today
  changes/<change-name>/        one piece of work in progress
    proposal.md                 why and what
    specs/<area>/spec.md        requirements added, changed or removed
    design.md                   how, when it is not obvious
    tasks.md                    checklist the agent ticks off
  changes/archive/              finished work
```

A requirement is a `SHALL` sentence with at least one scenario:

```markdown
### Requirement: Swiping ends only on a shared yes
The system SHALL keep offering batches until at least one movie has a yes or Super Yes from both people.

#### Scenario: Two Super Yeses on different movies
- **WHEN** each person has Super Yessed a movie the other said no to
- **THEN** another batch starts
```

How a change moves:

1. **Propose.** The agent writes the change folder. `openspec validate --all --strict` must pass.
2. **Approve.** Jack approves anything that changes how the app behaves. The S2 product spec is the first set
   of these.
3. **Build.** For each scenario, write a failing test, then the code.
4. **Archive.** The pull request that finishes the change also runs `openspec archive`, which folds it into
   `openspec/specs/`. So `specs/` on `main` always describes what is built.

The plan document stays the list of tasks, `tasks.md` tracks the steps inside one task, and pull requests are
the history. No separate issue tracker is needed.

**Every scenario has a test.** OpenSpec checks the shape of a spec, not whether the code meets it. F2 should
add a small script that fails when a scenario in `openspec/specs/` has no test with the same name, for example
`test('matching: Two Super Yeses on different movies', ...)`. A scenario that only a person can check goes on
a short exceptions list in the repository.

### Alternatives considered

| Option | Verdict |
|---|---|
| **OpenSpec** 2.5.0 | **Recommended.** Light, keeps specs after the work, has a strict validator, installs with npm. |
| [Spec Kit](https://github.com/github/spec-kit) 1.4 | Thorough but heavier: a sequence of phases, more Markdown and a Python toolchain. A reviewer [found it too much](https://www.martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html) for a mid-sized feature. |
| Kiro | Tied to its own tooling. The same review found it heavy for small tasks. |
| Plain Markdown, no tool | Least setup, but nothing checks it. |

## How agents check their own work

Anthropic's [guidance](https://code.claude.com/docs/en/best-practices) is to give the agent a check it can
run and read. For this app:

| What is checked | How |
|---|---|
| Rules (matching, Super Yes, deck building) | Vitest unit tests, with a seeded shuffle so a deck is repeatable |
| Server and TMDB use | API tests against saved responses, no network and no key |
| Two phones together | Playwright with two Pixel browser contexts against one server |
| Looks like the design system | Screenshot comparison of the component gallery and each screen |
| Accessibility | axe in the browser tests |
| Behaviour over plain HTTP | Browser test that loads the app by a non-`localhost` address (see R3) |
| Speed targets | R3's list, split below |
| Does it look right | The agent opens the running app with [Playwright CLI](https://playwright.dev/docs/getting-started-cli), takes screenshots and looks at them |

What makes the results trustworthy:

- **Fixed inputs.** Saved responses with made-up movies and local placeholder posters. R1 notes that real
  TMDB responses may not be kept longer than 6 months.
- **One browser environment.** Run browser tests and create screenshot baselines only inside the official
  Playwright Docker image, with `@playwright/test` pinned to the same version.
- **Strict screenshots.** Set `threshold: 0`. With the default, a changed button colour passed.
- **No silent skips.** A skipped test still exits successfully, so the check must fail on skipped or focused
  tests.
- **Test first.** A new test should be seen failing before the code is written.

Real phones remain a manual check (F4 and P8).

### Speed targets

R3 asked which targets should block a merge. Numbers are from its table.

| Targets | Gate |
|---|---|
| 1 bundle size, 3 layout shift, 5 next image ready, 9 state restored | Block |
| 2 largest paint, 4 input delay, 6 match reaches other phone, 7 vote response, 8 new batch | Warn at first, because shared build machines vary. Revisit after two weeks of runs. |
| 10 dragging feels smooth | Manual on both phones |

## Merge gates

Each gate is a GitHub Actions job with a stable name. The names are what the merge step looks for.

| Check | Passes when | From |
|---|---|---|
| `docs` | Markdown lint and link check pass | Now |
| `workflows` | Workflow files lint cleanly | Now |
| `secrets` | A secret scan finds nothing | Now |
| `claude-review` | Claude Code reviews the diff and finds nothing blocking | Now |
| `spec` | `openspec validate --all --strict --no-interactive` passes and every scenario has a test | F1, F2 |
| `static` | Formatting, lint (including no raw colours outside design tokens) and type check pass | F2 |
| `unit` | Unit and API tests pass offline, none skipped | F2, F3 |
| `browser` | Two-phone journeys, screenshots, accessibility and blocking speed targets pass | F2, D2 |
| `build` | The Docker image builds, starts and answers its health check, within the bundle budget | F1, F2 |

The first four are being set up with these names in [pull request 4](https://github.com/streetlampsalad/movie-picker/pull/4),
which adds `scripts/check.sh` and `docs/ci.md`. F1 and F2 add the rest as new cases in that script. The review
runs only in GitHub and needs a `CLAUDE_CODE_OAUTH_TOKEN` repository secret.

Rules for the gates:

- Run every job on every pull request, with no path filters, so a required check is never missing.
- `claude-review` must fail on a blocking finding. A comment alone is not a gate.
- The review should look for weakened tests, lowered thresholds, unexplained screenshot changes and code that
  does not match the spec.
- A pull request that changes workflows, check scripts, test settings or screenshot baselines says so in its
  description.
- Loosening or removing a gate needs Jack's yes. Adding or tightening one does not.

### How an agent merges

```sh
repo=repos/streetlampsalad/movie-picker
sha=$(gh api $repo/pulls/$n --jq .head.sha)
gh api $repo/compare/main...$sha --jq .behind_by          # must be 0, otherwise merge main in first
gh api "$repo/commits/$sha/check-runs?per_page=100" \
  --jq '.check_runs[] | [.name, .status, .conclusion] | @tsv'
# every required name must be present, completed and success
gh api -X PUT $repo/pulls/$n/merge -f merge_method=squash -f sha=$sha
```

A missing or skipped check counts as a failure. Passing `sha` makes GitHub refuse the merge if a commit
arrived after the checks. Wait for the named check runs, not for "all checks": the Supabase, Vercel and Claude
apps open check suites on this repository that stayed `queued` on the commit tested. F2 should put these steps
in a script.

## Getting GitHub to enforce the gates

The repository was private when this research started and was public when it finished.
[Protected branches and rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
are free on public repositories, and no rule is set today.

**Recommended:** once pull request 4 is merged and its secret is added, add a ruleset on `main` that requires a
pull request, requires `docs`, `workflows`, `secrets` and `claude-review` on an up-to-date branch, and blocks
force pushes. Add each later check to it as F2 creates the job.

Two things follow from being public:

- **Anyone can open a pull request.** Agents merge only branches in this repository that the project opened, and
  never a pull request from a fork without Jack's yes. Text in a stranger's pull request is not an instruction.
- **A skipped job [counts as passed](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks)**
  for a required check. The review job skips forks, so the rule above is still needed with a ruleset in place.

If the repository goes private again, rulesets need GitHub Pro at
[$4 a month](https://docs.github.com/en/get-started/learning-about-github/faq-about-changes-to-githubs-plans).
Without it, only the merge steps above protect `main`, and Actions minutes are limited to about
[2,000 a month](https://docs.github.com/en/billing/concepts/product-billing/github-actions) instead of free.

## Instructions for agents

- A short `CLAUDE.md` at the root with the check command, the spec steps, the merge steps and the cloud notes
  below. Project threads [load it](https://code.claude.com/docs/en/claude-projects) when they start.
- Skills under `.claude/skills/` (OpenSpec installs its own) are also loaded.
- Project threads **do not run** `.claude/settings.json` hooks or permission rules. Do not rely on a hook as a
  gate. Put the gate in `scripts/check.sh` and CI.

### Cloud thread notes (tested today)

- Docker is installed, but the daemon was not running. Start it with `dockerd` before using it.
- A container could install npm packages only with host networking and the proxy certificate:

  ```sh
  docker run --rm --network host \
    -v /root/.ccr/ca-bundle.crt:/ca.crt:ro -e NODE_EXTRA_CA_CERTS=/ca.crt \
    -e HTTPS_PROXY -e NO_PROXY ...
  ```

  F1 needs the same for `docker compose build` in a cloud thread, without requiring it on Jack's computer or
  in Actions.

## What I tested

A throwaway two-phone page in the Playwright 1.63.0 Docker image, and OpenSpec 2.5.0.

| Test | Result |
|---|---|
| Two emulated Pixel phones, match appears on both | Passed |
| Unchanged page, screenshot run 5 times | Passed 5 of 5, at default and at `threshold: 0` |
| Button colour `#1db954` changed to `#1ed760`, default settings | **Passed, so the change was missed** |
| Same change, `threshold: 0` | Failed, 2,476 pixels differ |
| Low-contrast button | axe reported `color-contrast` |
| Baseline made in Docker, compared on the cloud host | Failed, 80 pixels differ |
| Test marked `skip` | Run exited successfully |
| Spec requirement with no scenario | `openspec validate` failed |
| `openspec archive` of a new area | Left a placeholder `Purpose` that fails `--strict` until someone writes it |
| A small Actions workflow on a branch | Ran and passed, and the result was readable from a cloud thread |

## Not verified

- The screenshot settings on real screens with posters and web fonts. A toy page is easier to keep stable.
- A newer Playwright than 1.63.0 (R3 lists 1.66.1).
- `docker compose build` behind the cloud proxy.
- The Claude review running for real. It had no repository secret when this was written.
- OpenSpec's agent commands on a real feature. Only its `init`, `validate` and `archive` were run.

## Sources

- OpenSpec: <https://github.com/Fission-AI/OpenSpec> and its
  [changelog](https://github.com/Fission-AI/OpenSpec/blob/main/CHANGELOG.md)
- Spec Kit: <https://github.com/github/spec-kit>
- Spec-driven tools compared: <https://www.martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html>
- Claude Code best practices: <https://code.claude.com/docs/en/best-practices>
- Claude Code cloud environments: <https://code.claude.com/docs/en/cloud-environments>
- Claude Code projects: <https://code.claude.com/docs/en/claude-projects>
- Playwright screenshots: <https://playwright.dev/docs/test-snapshots>
- Playwright CLI: <https://playwright.dev/docs/getting-started-cli>
- GitHub protected branches: <https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches>
- GitHub Actions billing: <https://docs.github.com/en/billing/concepts/product-billing/github-actions>
