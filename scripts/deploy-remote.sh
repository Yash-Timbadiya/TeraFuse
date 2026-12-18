#!/usr/bin/env bash
# Runs on the server, as the deploy user, from inside a freshly unpacked
# release folder: /opt/terafuse/releases/<commit>. Installs the production
# dependencies, points /opt/terafuse/current at this release, restarts the
# service and checks it answers. If it does not, the previous release comes
# back. Called by .github/workflows/deploy.yml.
set -euo pipefail

APP=/opt/terafuse
RELEASE="$(pwd -P)"
KEEP=3

case "$RELEASE" in
  "$APP"/releases/*) ;;
  *) echo "Run this from inside $APP/releases/<release>." >&2; exit 1 ;;
esac

echo "Installing production dependencies"
CI=1 pnpm install --prod --frozen-lockfile --reporter=append-only

PREVIOUS="$(readlink -f "$APP/current" 2>/dev/null || true)"

switch_to() {
  ln -sfn "$1" "$APP/current.next"
  mv -Tf "$APP/current.next" "$APP/current"
  sudo /usr/bin/systemctl restart terafuse
}

healthy() {
  for _ in $(seq 1 30); do
    if curl -fs -o /dev/null --max-time 3 http://127.0.0.1:3000/api/config; then return 0; fi
    sleep 2
  done
  return 1
}

echo "Switching to $(basename "$RELEASE")"
switch_to "$RELEASE"

if healthy; then
  echo "Live: $(basename "$RELEASE")"
else
  echo "The new release did not answer within a minute." >&2
  if [ -n "$PREVIOUS" ] && [ -d "$PREVIOUS" ] && [ "$PREVIOUS" != "$RELEASE" ]; then
    echo "Going back to $(basename "$PREVIOUS")" >&2
    switch_to "$PREVIOUS"
    healthy && echo "Previous release is answering again." >&2
  fi
  exit 1
fi

# Keep the newest few releases for a quick manual rollback; remove the rest.
cd "$APP/releases"
ls -1t | tail -n +$((KEEP + 1)) | while read -r old; do
  [ "$APP/releases/$old" = "$(readlink -f "$APP/current")" ] || rm -rf -- "$old"
done
