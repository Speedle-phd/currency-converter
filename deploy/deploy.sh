#!/usr/bin/env bash
# deploy/deploy.sh: deploys one commit of main on the server. Keep it LF (.gitattributes).
#
# Started by GitHub Actions over SSH as the `deploy` user, whose key may run nothing else
# (/home/deploy/.ssh/authorized_keys):
#   command="/bin/bash /docker/currency/deploy/deploy.sh",restrict ssh-ed25519 AAAA… github-actions-currency-converter
# The commit id arrives in SSH_ORIGINAL_COMMAND. By hand, as deploy, in the app folder:
#   bash deploy/deploy.sh <full commit id>
#
# 1. check the commit is on main     2. check out that commit (compose file and this script)
# 3. pull its image, start it, wait until healthy
# 4. on failure start the previous version again
# 5. keep the images of the current and previous version, remove older ones
#
# The app has no database, so there is nothing to back up.
# Everything is inside main(), called on the last line: bash has read the whole function
# before step 2 replaces this file with the new commit's version.
set -Eeuo pipefail

APP=currency-converter
APP_DIR=/docker/currency
STATE_DIR=/docker/currency-state
STATE_FILE="$STATE_DIR/deployed-commit"
ENV_FILE=.env
IMAGE=ghcr.io/speedle-phd/$APP
SERVICE=app
WAIT_SECONDS=120

log() { printf '%s  %s\n' "$(date -u +%H:%M:%S)" "$*"; }
fail() {
   log "ERROR: $*"
   exit 1
}
# docker compose with the server's settings and an image tag (APP_TAG is used in compose.yaml).
compose() { APP_TAG="$1" docker compose --env-file "$ENV_FILE" "${@:2}"; }

# A plain `docker compose up -d` (no APP_TAG) then starts the deployed version, not a newer `main`.
retag() { docker tag "$IMAGE:$1" "$IMAGE:main"; }

cleanup() {
   local ref
   { docker images --format '{{.Repository}}:{{.Tag}}' | grep "^$IMAGE:" || true; } | while read -r ref; do
      case "${ref##*:}" in
         "$1" | "$2" | main) ;;
         *) docker image rm "$ref" >/dev/null || true ;;
      esac
   done
   docker image prune -f --filter "label=org.opencontainers.image.source=https://github.com/Speedle-phd/$APP" >/dev/null ||
      log "image cleanup failed (the deploy itself succeeded)"
}

start() { compose "$1" up -d --no-build --wait --wait-timeout "$WAIT_SECONDS" "$SERVICE"; }

rollback() {
   local previous="$1" head="$2"
   if [[ -n "$previous" ]]; then
      log "rolling back to ${previous:0:7}"
      git -c advice.detachedHead=false checkout --quiet --detach "$previous"
      if start "$previous"; then
         retag "$previous"
         log "back on ${previous:0:7}"
      else
         log "the previous version isn't healthy either: look at 'docker compose ps' and the logs"
      fi
   else
      # First automatic deploy: nothing was pulled before, so build the old commit on the server.
      log "first deploy: going back to ${head:0:7}, built on the server"
      git -c advice.detachedHead=false checkout --quiet --detach "$head"
      compose main up -d --build --wait --wait-timeout "$WAIT_SECONDS" "$SERVICE" ||
         log "that isn't healthy either: look at 'docker compose ps'"
   fi
}

main() {
   local sha="${SSH_ORIGINAL_COMMAND:-${1:-}}"
   [[ "$sha" =~ ^[0-9a-f]{40}$ ]] || fail "expected a full commit id, got '${sha:0:60}'"

   mkdir -p "$STATE_DIR"
   exec 9>"$STATE_DIR/.deploy.lock"
   flock -n 9 || fail "another deploy is running"

   cd "$APP_DIR"
   [[ -f "$ENV_FILE" ]] || fail "$APP_DIR/$ENV_FILE is missing"
   [[ -z "$(git status --porcelain --untracked-files=no)" ]] ||
      fail "changed files in $APP_DIR (see 'git status'); undo or commit them first"

   log "fetching main"
   git fetch --quiet origin main
   git merge-base --is-ancestor "$sha" FETCH_HEAD || fail "${sha:0:7} is not on main"

   local previous="" head
   [[ -f "$STATE_FILE" ]] && previous="$(<"$STATE_FILE")"
   head="$(git rev-parse HEAD)"

   log "checking out ${sha:0:7}"
   git -c advice.detachedHead=false checkout --quiet --detach "$sha"

   log "pulling the image"
   compose "$sha" pull --quiet "$SERVICE"

   log "starting ${sha:0:7} (waiting up to ${WAIT_SECONDS}s for healthy)"
   if start "$sha"; then
      echo "$sha" >"$STATE_FILE"
      retag "$sha"
      cleanup "$sha" "${previous:-none}"
      compose "$sha" ps "$SERVICE"
      log "deployed ${sha:0:7}"
   else
      log "not healthy:"
      compose "$sha" ps "$SERVICE" || true
      compose "$sha" logs --tail 40 "$SERVICE" || true
      rollback "$previous" "$head"
      fail "deploy of ${sha:0:7} failed"
   fi
}

main "$@"
exit
