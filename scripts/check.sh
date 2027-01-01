#!/usr/bin/env bash
# Runs the quality gates. CI runs this same script, so a local pass means a CI pass.
# Needs only Docker and git.
#
#   scripts/check.sh                      run every check
#   scripts/check.sh docs                 Markdown lint and local link check
#   scripts/check.sh workflows            GitHub Actions lint
#   scripts/check.sh secrets              secret scan over the git history
#   scripts/check.sh spec                 specs validate and every built scenario has a test
#   scripts/check.sh static               formatting, lint, types and raw colours
#   scripts/check.sh unit                 unit and API tests, offline
#   scripts/check.sh browser              two-phone browser tests and screenshots, offline
#   scripts/check.sh build                image builds, starts, is healthy and within budget
#
#   scripts/check.sh format               rewrite files with the formatter
#   scripts/check.sh update-screenshots   redraw the screenshot baselines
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

# build_stage <Dockerfile stage>: builds it and prints nothing but errors and progress.
build_stage() {
  local args=(--target "$1" --tag "movie-picker-check:$1")
  # Cloud agent sessions reach package registries through a proxy with its own certificate.
  local ca=/root/.ccr/ca-bundle.crt
  if [[ -n "${HTTPS_PROXY:-}" && -f "$ca" ]]; then
    args+=(--network host --build-arg HTTPS_PROXY --build-arg NO_PROXY --secret "id=ca,src=$ca")
  fi
  DOCKER_BUILDKIT=1 docker build "${args[@]}" .
}

# offline <image> <command...>: runs with no network, so tests cannot reach TMDB or anything else.
offline() {
  docker run --rm --network none "$@"
}

check_docs() {
  run "$MARKDOWNLINT" "**/*.md" "#**/node_modules" "#test-results"
  run "$LYCHEE" --offline --include-fragments --no-progress \
    --exclude-path node_modules --exclude-path test-results '**/*.md'
}

check_workflows() {
  run "$ACTIONLINT" -color
}

check_secrets() {
  run "$GITLEAKS" git --redact --no-banner /repo
}

check_spec() {
  build_stage dev
  offline movie-picker-check:dev npm run check:spec
}

check_static() {
  build_stage dev
  offline movie-picker-check:dev npm run check:static
}

check_unit() {
  build_stage dev
  offline movie-picker-check:dev npm run check:unit
}

# browser_tests [docker run options] -- [playwright options]
browser_tests() {
  local options=()
  while [[ $# -gt 0 && "$1" != "--" ]]; do
    options+=("$1")
    shift
  done
  shift
  build_stage browser
  mkdir -p test-results
  # movie.test makes the app load over plain HTTP from a name that is not localhost, as on a phone.
  offline --add-host movie.test:127.0.0.1 --ipc=host \
    --volume "$PWD/test-results:/app/test-results" ${options[@]+"${options[@]}"} \
    movie-picker-check:browser node node_modules/@playwright/test/cli.js test "$@"
}

check_browser() {
  browser_tests --
}

update_screenshots() {
  mkdir -p test/browser/__screenshots__
  browser_tests --volume "$PWD/test/browser/__screenshots__:/app/test/browser/__screenshots__" \
    -- --update-snapshots=changed
}

check_build() {
  build_stage build
  offline movie-picker-check:build npm run check:bundle
  build_stage app

  # Start it the way a person does, on a random port and with its own throwaway volume.
  local compose=(env APP_IMAGE=movie-picker-check:app HOST_PORT=0
    docker compose --project-name movie-picker-check)
  trap 'env APP_IMAGE=movie-picker-check:app HOST_PORT=0 \
    docker compose --project-name movie-picker-check down --volumes >/dev/null 2>&1' EXIT
  "${compose[@]}" up --detach --no-build --wait --wait-timeout 60 ||
    {
      "${compose[@]}" logs
      return 1
    }
  "${compose[@]}" exec -T app node -e '
    const { existsSync } = require("node:fs")
    const fail = (why) => { console.error(why); process.exit(1) }
    if (process.getuid() === 0) fail("the app runs as root")
    for (const path of ["/app/.env", "/app/test"]) if (existsSync(path)) fail(path + " is in the image")
    fetch("http://127.0.0.1:3000/").then(async (r) => {
      if (!r.ok || !(await r.text()).includes("Movie Picker")) fail("the web app is not served")
      console.log("build: the app started, is healthy and serves the web app")
    })'
  "${compose[@]}" down --volumes
  trap - EXIT
}

format() {
  build_stage dev
  docker run --rm --network none --volume "$PWD:/app" --volume /app/node_modules \
    movie-picker-check:dev npm run format
}

case "${1:-all}" in
  docs) check_docs ;;
  workflows) check_workflows ;;
  secrets) check_secrets ;;
  spec) check_spec ;;
  static) check_static ;;
  unit) check_unit ;;
  browser) check_browser ;;
  build) check_build ;;
  format) format ;;
  update-screenshots) update_screenshots ;;
  all)
    check_docs
    check_workflows
    check_secrets
    check_spec
    check_static
    check_unit
    check_browser
    check_build
    ;;
  *)
    echo "usage: scripts/check.sh [docs|workflows|secrets|spec|static|unit|browser|build|format|update-screenshots]" >&2
    exit 2
    ;;
esac
