#!/usr/bin/env bash
# Merges a pull request only if the gates in docs/decisions/0008 hold. Needs the gh CLI.
#   scripts/merge.sh <pull request number>
set -euo pipefail

REPO=streetlampsalad/movie-picker
# `codeql` is the job that runs the scan. `CodeQL` is GitHub's verdict on the alerts it found. The
# "Protect main" ruleset requires neither, so this script is what stops a merge on them.
REQUIRED=(docs workflows secrets claude-review codeql CodeQL spec static unit browser build)

pr=${1:?usage: scripts/merge.sh <pull request number>}
fail() {
  echo "Not merging #$pr: $1" >&2
  exit 1
}

read -r state base sha head_repo < <(gh api "repos/$REPO/pulls/$pr" \
  --jq '[.state, .base.ref, .head.sha, (.head.repo.full_name // "none")] | @tsv')
[[ $state == open ]] || fail "it is $state"
[[ $base == main ]] || fail "it targets $base, not main"
[[ $head_repo == "$REPO" ]] || fail "it comes from a fork, which needs the owner's approval"

behind=$(gh api "repos/$REPO/compare/main...$sha" --jq .behind_by)
[[ $behind == 0 ]] || fail "the branch is $behind commits behind main"

runs=$(gh api "repos/$REPO/commits/$sha/check-runs?per_page=100" \
  --jq '.check_runs[] | "\(.name) \(.status) \(.conclusion)"')
# Shows what CodeQL said, as a pass can still come with minor alerts.
gh api "repos/$REPO/commits/$sha/check-runs?per_page=100" \
  --jq '.check_runs[] | select(.name == "CodeQL") | "CodeQL: \(.output.title) \(.html_url)"'

for name in "${REQUIRED[@]}"; do
  found=$(grep -E "^$name " <<<"$runs" || true)
  [[ -n $found ]] || fail "the $name check has not run on $sha"
  if grep -qvxF "$name completed success" <<<"$found"; then
    fail "the $name check has not passed on $sha"
  fi
done

# Passing the sha makes GitHub refuse if a commit arrived after the checks.
gh api -X PUT "repos/$REPO/pulls/$pr/merge" -f merge_method=squash -f sha="$sha"
