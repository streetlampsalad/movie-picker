#!/usr/bin/env bash
# Runs the quality gates. CI runs this same script, so a local pass means a CI pass.
# Needs only Docker and git.
#
#   scripts/check.sh            run every check
#   scripts/check.sh docs       Markdown lint and local link check
#   scripts/check.sh workflows  GitHub Actions lint
#   scripts/check.sh secrets    secret scan over the git history
set -euo pipefail

MARKDOWNLINT=davidanson/markdownlint-cli2:v0.25.0
LYCHEE=lycheeverse/lychee:0.25.0
ACTIONLINT=rhysd/actionlint:1.7.12
GITLEAKS=zricethezav/gitleaks:v8.30.1

cd "$(dirname "${BASH_SOURCE[0]}")/.."
# Stops Git Bash on Windows from rewriting the container paths.
export MSYS_NO_PATHCONV=1

run() {
  docker run --rm --volume "$PWD:/repo:ro" --workdir /repo "$@"
}

check_docs() {
  run "$MARKDOWNLINT" "**/*.md" "#**/node_modules"
  run "$LYCHEE" --offline --include-fragments --no-progress --exclude-path node_modules '**/*.md'
}

check_workflows() {
  run "$ACTIONLINT" -color
}

check_secrets() {
  run "$GITLEAKS" git --redact --no-banner /repo
}

case "${1:-all}" in
  docs) check_docs ;;
  workflows) check_workflows ;;
  secrets) check_secrets ;;
  all)
    check_docs
    check_workflows
    check_secrets
    ;;
  *)
    echo "usage: scripts/check.sh [docs|workflows|secrets|all]" >&2
    exit 2
    ;;
esac
