#!/usr/bin/env bash
# ============================================================================
# Grocery app — run this from your machine (Git Bash on Windows).
#
#   ./deploy/ship.sh              deploy the current source, release-per-deploy
#   ./deploy/ship.sh --status     pm2 + disk + last backups, read only
#   ./deploy/ship.sh --route      add/confirm the Caddy HTTPS route for the domain
#
# The repository is not used on the server: this ships a tar of `app/` over scp
# (rsync is usually missing on Windows) and the box does the build, exactly like
# deploy/ship.sh in Nexora Books.
#
# Everything stateful stays on the box between deploys: the SQLite file and the
# uploaded UPI proof photos. See deploy/RUNBOOK.md.
# ============================================================================
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(dirname "$HERE")"           # the grocery project folder
APP_LOCAL="$ROOT/app"               # the Next.js app inside it

# shellcheck source=/dev/null
. "$HERE/config.sh"

MODE="${1:-deploy}"
TS="$(date -u +%Y%m%d%H%M%S)"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

ssh_run() {
  ssh -i "$GROCERY_SSH_KEY" -o StrictHostKeyChecking=accept-new -o ServerAliveInterval=15 \
      "$GROCERY_SSH_TARGET" "$@"
}
scp_to() {
  scp -i "$GROCERY_SSH_KEY" -o StrictHostKeyChecking=accept-new "$@"
}

# The IP this app is published from, so a hostname can be probed even while DNS
# still points somewhere else.
SERVER_IP="${GROCERY_SSH_TARGET#*@}"

# A Hostinger parking page answers HTTPS with 200 and its own Let's Encrypt
# certificate, so "HTTP 200" proves nothing about your app. This asks the page
# who it is. Prints one line, returns 0 only when the answer is this app.
verify_https() {
  local host="$1" force_ip="${2:-}" verdict body hdr code server
  body="$(mktemp)"
  local -a args=(-s --max-time 25)
  [ -n "$force_ip" ] && args+=(--resolve "$host:443:$force_ip")
  hdr="$(curl "${args[@]}" -o "$body" -D - "https://$host/" 2>/dev/null | tr -d '\r')"
  code="$(printf '%s\n' "$hdr" | awk '/^HTTP/{c=$2} END{print c}')"
  server="$(printf '%s\n' "$hdr" | awk -v IGNORECASE=1 '/^server:/{print $2}' | tail -1)"
  if [ ! -s "$body" ] && [ -z "$code" ]; then
    verdict="no answer (DNS or certificate not ready)"
  elif grep -qi 'Parked Domain name' "$body"; then
    verdict="Hostinger PARKING page, not this app (Server: ${server:-?})"
  elif grep -qiE 'Mandi Direct|wholesale rations' "$body"; then
    verdict="this app (HTTP ${code:-?}, Server: ${server:-?})"
    rm -f "$body"; printf '%-30s -> %s\n' "$host" "$verdict"; return 0
  else
    verdict="something else (HTTP ${code:-?}, Server: ${server:-?}, no app marker in the HTML)"
  fi
  rm -f "$body"
  printf '%-30s -> %s\n' "$host" "$verdict"
  return 1
}

echo "==> target $GROCERY_SSH_TARGET  app_root $GROCERY_APP_ROOT  port $GROCERY_PORT  domain $GROCERY_DOMAIN"

case "$MODE" in
  --status)
    ssh_run "echo '--- releases ---'; ls -1dt $GROCERY_APP_ROOT/releases/*/ 2>/dev/null | head -5;
             echo '--- current -> '\$(readlink -f $GROCERY_APP_ROOT/current 2>/dev/null || echo none);
             echo '--- pm2 ---'; pm2 ls;
             echo '--- this app in pm2 ---'; pm2 describe $GROCERY_APP_NAME >/dev/null 2>&1 && echo \"$GROCERY_APP_NAME: in pm2, good\" || echo \"$GROCERY_APP_NAME: ABSENT from pm2 — another project's resurrect dropped it. Fix: cd $GROCERY_APP_ROOT && pm2 start ecosystem.config.cjs && pm2 save\";
             echo '--- listening on the bridge ---'; ss -ltn | grep -E '172.17.0.1:(3000|3100)' || echo 'nothing';
             echo '--- is $GROCERY_PORT bound at all ---'; ss -ltn | grep -qE \"172.17.0.1:$GROCERY_PORT\" && echo \"port $GROCERY_PORT: listening, Caddy can reach it\" || echo \"port $GROCERY_PORT: NOT LISTENING — https answers 502 until the app is started\";
             echo '--- public $GROCERY_PORT (must be refused) ---'; ss -ltn | grep -E '0.0.0.0:$GROCERY_PORT|\[::\]:$GROCERY_PORT' && echo 'EXPOSED' || echo 'refused, good';
             echo '--- disk ---'; df -h / | tail -1;
             echo '--- app db + uploads ---'; ls -l $GROCERY_APP_ROOT/data/ 2>/dev/null; du -sh $GROCERY_APP_ROOT/shared/uploads 2>/dev/null;
             echo '--- last backups ---'; ls -lht $GROCERY_APP_ROOT/backups 2>/dev/null | head -6;
             echo '--- backup cron + last run ---'; crontab -l 2>/dev/null | grep -F \"$GROCERY_APP_NAME-backup.sh\" || echo 'NO CRON LINE INSTALLED'; tail -3 $GROCERY_APP_ROOT/logs/backup.log 2>/dev/null || echo '(no backup.log yet — the hourly job has not run since the last deploy)';
             echo '--- caddy site block for this app, live config (want exactly 1) ---'; docker exec $GROCERY_CADDY_CONTAINER cat /etc/caddy/Caddyfile | grep -cE \"^[[:space:]]*$GROCERY_DOMAIN[[:space:]]*,\";
             echo '--- ... and in the compose heredoc (want exactly 1) ---'; grep -cE \"^[[:space:]]*$GROCERY_DOMAIN[[:space:]]*,\" $GROCERY_CADDY_COMPOSE;
             echo '--- receipts directory ---'; ls -l $GROCERY_APP_ROOT/shared/uploads 2>/dev/null | tail -5;
             echo '--- uploads route in the running release ---'; ls $GROCERY_APP_ROOT/current/src/app/uploads 2>/dev/null || echo 'MISSING: the /uploads route is not in this build'"
    echo '--- every hostname routed to port '"$GROCERY_PORT"' (this app) ---'
    ssh_run "docker exec $GROCERY_CADDY_CONTAINER cat /etc/caddy/Caddyfile" \
      | awk -v port="host.docker.internal:$GROCERY_PORT" '
          /^[^ \t].*\{$/ { block = $0 }
          index($0, port) { print "  " block }'
    echo '--- what each of those names resolves to right now ---'
    for host in "$GROCERY_DOMAIN" "www.$GROCERY_DOMAIN"; do
      printf '  %-30s %s\n' "$host" "$(node -e "
        const dns=require('node:dns/promises');const r=new dns.Resolver();
        r.setServers(['1.1.1.1','8.8.8.8']);
        r.resolve4(process.argv[1]).then(a=>console.log(a.join(' '))).catch(()=>console.log('no A record'));
      " "$host" 2>/dev/null || echo '(lookup unavailable)')"
    done
    exit 0
    ;;

  --route)
    echo "==> uploading caddy-route.sh"
    ssh_run "mkdir -p '$GROCERY_APP_ROOT/incoming'"
    scp_to -q "$HERE/caddy-route.sh" "$GROCERY_SSH_TARGET:$GROCERY_APP_ROOT/incoming/caddy-route-$TS.sh"
    ssh_run "chmod 700 $GROCERY_APP_ROOT/incoming/caddy-route-$TS.sh && \
             DOMAIN='$GROCERY_DOMAIN' APP_PORT='$GROCERY_PORT' APP_LOCK='$GROCERY_APP_ROOT' DRY_RUN='${DRY_RUN:-0}' WWW='${WWW:-1}' \
             CADDY_CONTAINER='$GROCERY_CADDY_CONTAINER' CADDY_COMPOSE='$GROCERY_CADDY_COMPOSE' \
             bash $GROCERY_APP_ROOT/incoming/caddy-route-$TS.sh; rm -f $GROCERY_APP_ROOT/incoming/caddy-route-$TS.sh"
    echo
    echo "==> checking who answers, by real DNS first"
    HOSTS_TO_CHECK="$GROCERY_DOMAIN"
    [ "${WWW:-1}" = 1 ] && HOSTS_TO_CHECK="$GROCERY_DOMAIN www.$GROCERY_DOMAIN"
    for host in $HOSTS_TO_CHECK; do
      verify_https "$host" || true
    done
    echo
    echo "==> same request, forced to $SERVER_IP (proves the server side is ready even if DNS lags)"
    for host in $HOSTS_TO_CHECK; do
      verify_https "$host" "$SERVER_IP" || true
    done
    echo
    echo "    If DNS is not there yet: Hostinger hPanel -> Domains -> $GROCERY_DOMAIN -> DNS Zone,"
    echo "    change record '@' A to $SERVER_IP (leave 'www' as a CNAME to the apex). Caddy then"
    echo "    issues the certificate on the first real request; nothing else needs doing here."
    exit 0
    ;;

  deploy)
    ;;

  *)
    echo "unknown mode: $MODE (use --status, --route, or nothing)" >&2
    exit 2
    ;;
esac

[ -d "$APP_LOCAL" ] || { echo "!!! no app directory at $APP_LOCAL" >&2; exit 1; }

echo "==> packing app source (no node_modules, no .next, no database, no uploads, no .env)"
# Anchored excludes: tar patterns are unanchored by default, and a bare
# `--exclude=uploads` silently drops app/src/app/uploads/ — the route that reads
# the receipts back — along with public/uploads.
tar -czf "$STAGE/grocery-$TS.tgz" \
  --exclude=node_modules \
  --exclude=.next \
  --exclude=.build \
  --exclude=app/data \
  --exclude=app/public/uploads \
  --exclude='*.db' \
  --exclude='*.db-shm' \
  --exclude='*.db-wal' \
  --exclude='*.db-journal' \
  --exclude='*.tsbuildinfo' \
  --exclude='.env*' \
  --exclude='*.log' \
  --exclude=.git \
  -C "$ROOT" app
tar -czf "$STAGE/grocery-deploy-$TS.tgz" -C "$ROOT" deploy

echo "    $(du -h "$STAGE/grocery-$TS.tgz" | cut -f1) app + $(du -h "$STAGE/grocery-deploy-$TS.tgz" | cut -f1) deploy scripts"

echo "==> uploading"
ssh_run "mkdir -p '$GROCERY_APP_ROOT/incoming'"
scp_to -q "$STAGE/grocery-$TS.tgz" "$STAGE/grocery-deploy-$TS.tgz" "$GROCERY_SSH_TARGET:$GROCERY_APP_ROOT/incoming/"

echo "==> building and switching releases on the server"
echo "    (the running app keeps serving until the new build passes its health check)"
ssh_run "APP_ROOT='$GROCERY_APP_ROOT' APP_NAME='$GROCERY_APP_NAME' APP_PORT='$GROCERY_PORT' \
         APP_BIND_HOST='$GROCERY_BIND_HOST' KEEP_RELEASES='$GROCERY_KEEP_RELEASES' \
         GROCERY_DOMAIN='$GROCERY_DOMAIN' \
         bash -s -- '$GROCERY_APP_ROOT/incoming/grocery-$TS.tgz' '$GROCERY_APP_ROOT/incoming/grocery-deploy-$TS.tgz'" < "$HERE/remote-deploy.sh"

echo
echo "==> deployed. https://$GROCERY_DOMAIN"
ssh_run "cd '$GROCERY_APP_ROOT' && echo 'current -> '\$(readlink -f current) && pm2 ls | sed -n '1,6p'"
echo
echo "==> who answers as $GROCERY_DOMAIN. The second line is the same request pointed"
echo "    at $SERVER_IP by hand, which proves the server side is ready even if DNS lags."
# Informational only. A name that still points at Hostinger's parking page is the
# owner's pending DNS edit (RUNBOOK §8.1), not a failed deploy: the build above
# already passed its health check and is what the box is serving. It must not end
# the run with curl's exit code and make a good deploy look broken.
report_https() {
  local host="$1"
  verify_https "$host" && return 0
  verify_https "$host" "$SERVER_IP" && return 0
  echo "    $host is not answering as this app yet, and that is a DNS gap, not a deploy"
  echo "    failure: the release above is live on the box. See deploy/RUNBOOK.md §4 and §8."
  return 0
}
report_https "$GROCERY_DOMAIN"
report_https "www.$GROCERY_DOMAIN"
