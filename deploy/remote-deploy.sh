#!/usr/bin/env bash
# ============================================================================
# Runs ON the server, pushed over ssh by ship.sh. Do not run it locally.
#
# Pattern (same as Nexora Books on this box): build a brand new release while
# the old one keeps serving, flip the `current` symlink, reload pm2, health
# check, roll back automatically if the new build does not answer.
#
# Two pieces of state must survive every deploy and are therefore kept OUTSIDE
# the release tree:
#   * the SQLite file — passed at runtime as DATABASE_URL (src/db/index.ts),
#     never symlinked into the release: Turbopack's whole-project trace follows
#     a symlinked data/ out of the release root and aborts the build.
#   * the UPI proof photos — src/lib/uploads.ts reads UPLOAD_DIR, which
#     ecosystem.config.cjs points at shared/uploads. It used to be
#     ./public/uploads inside the release, which meant a deploy could serve
#     yesterday's receipts only by copying them in and back out again. An env
#     path is honest, and it is also the only way a runtime-written file is
#     reachable: `next start` serves public/ from the build snapshot, so a photo
#     saved after the build was a permanent 404.
#
# The first deploy on an empty box also generates the production credentials.
# They are written once to data/deployment-secrets.txt (0600) and are never
# printed to this log: the demo passwords in the public repository must not end
# up in a database that anyone on the internet can reach.
# ============================================================================
set -euo pipefail

APP_ROOT="${APP_ROOT:?APP_ROOT is required}"
APP_NAME="${APP_NAME:-grocery}"
APP_PORT="${APP_PORT:-3100}"
APP_BIND_HOST="${APP_BIND_HOST:-172.17.0.1}"
KEEP_RELEASES="${KEEP_RELEASES:-3}"
APP_ROOT_DOMAIN="${GROCERY_DOMAIN:-nexorasoftwares.shop}"
export APP_ROOT APP_BIND_HOST APP_PORT
export DATABASE_URL="${DATABASE_URL:-$APP_ROOT/data/mandi.db}"

TARBALL="${1:?usage: remote-deploy.sh <app tarball> <deploy tarball>}"
DEPLOY_TARBALL="${2:?usage: remote-deploy.sh <app tarball> <deploy tarball>}"

CURRENT="$APP_ROOT/current"
SECRETS="$APP_ROOT/data/deployment-secrets.txt"
SHARED_UPLOADS="$APP_ROOT/shared/uploads"
# The app writes and reads proofs here, outside the release tree. Exported so
# the build, the seed and the running process all agree on one directory.
export UPLOAD_DIR="$SHARED_UPLOADS"
TS="$(date -u +%Y%m%d%H%M%S)"
REL="$APP_ROOT/releases/$TS"
LOG="$APP_ROOT/logs/deploy-$TS.log"

mkdir -p "$APP_ROOT/releases" "$APP_ROOT/data" "$APP_ROOT/logs" "$APP_ROOT/backups" "$SHARED_UPLOADS"
chmod 700 "$APP_ROOT/data"

# One deploy at a time. Two concurrent runs share a release name when they start
# in the same second, and the second `next build` then dies with "Another next
# build process is already running" — seen on the first Hostinger ship. The lock
# is released when this shell exits.
exec 9> "$APP_ROOT/.deploy.lock"
flock -n 9 || {
  echo "!!! another deploy holds $APP_ROOT/.deploy.lock — wait for it instead of racing it" >&2
  exit 1
}

exec > >(tee -a "$LOG") 2>&1
echo "==> release $TS  app_root $APP_ROOT  port $APP_PORT"

echo "--- unpack"
mkdir -p "$REL"
tar -xzf "$TARBALL" -C "$REL" --strip-components=1

# The deploy scripts live outside the release tree, refreshed on every ship:
# ecosystem.config.cjs and the backup helper must be the versions that match
# this code, not the ones from the first deploy.
tar -xzf "$DEPLOY_TARBALL" -C "$APP_ROOT"
chmod 700 "$APP_ROOT/deploy" 2>/dev/null || true

# Nothing stateful is allowed to travel inside a release.
[ -d "$REL/data" ] && [ ! -L "$REL/data" ] && rm -rf "$REL/data" || true

# Photos written before UPLOAD_DIR existed lived in public/uploads INSIDE a
# release, which is why the old script copied them in and out on every deploy.
# Fold them into the one directory that is now the source of truth — newest wins,
# nothing deleted — for this release and for whatever is currently serving.
migrate_uploads_from() {
  local src="$1/public/uploads"
  [ -d "$src" ] || return 0
  local n
  n="$(find "$src" -type f | wc -l)"
  if [ "$n" -eq 0 ]; then rm -rf "$src"; return 0; fi
  if cp -au "$src/." "$SHARED_UPLOADS/"; then
    echo "--- adopted $n photo(s) from $src"
    rm -rf "$src"
  else
    echo "!!! could not copy $src into $SHARED_UPLOADS — leaving it where it is, do not prune that release"
  fi
}
migrate_uploads_from "$REL"
[ -e "$CURRENT" ] && migrate_uploads_from "$(readlink -f "$CURRENT")" || true

cp -f "$APP_ROOT/deploy/ecosystem.config.cjs" "$APP_ROOT/ecosystem.config.cjs"
install -m 0755 "$APP_ROOT/deploy/backup.sh" "/usr/local/bin/$APP_NAME-backup.sh" 2>/dev/null || true

# Hourly backup, at minute 5 so it never overlaps the nexora job on the same
# single-CPU box. Idempotent: this line is replaced, everything else in root's
# crontab is left exactly as it was.
CRON_LINE="5 * * * * APP_ROOT=$APP_ROOT /usr/local/bin/$APP_NAME-backup.sh >> $APP_ROOT/logs/backup.log 2>&1"
{ crontab -l 2>/dev/null | grep -Fv "$APP_NAME-backup.sh" || true; echo "$CRON_LINE"; } | crontab -
echo "--- cron: $(crontab -l | grep -Fc "$APP_NAME-backup.sh") grocery line installed"

cd "$REL"

echo "--- npm ci (compiles better-sqlite3 for linux — this is why you build on the box)"
npm ci --no-audit --no-fund

echo "--- next build"
# Build against a throwaway database inside the release so a build can never
# open or create live books. Runtime uses $APP_ROOT/data/mandi.db through
# DATABASE_URL (ecosystem.config.cjs).
DATABASE_URL="$REL/.build/mandi.db" \
  NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=1024}" npm run build
rm -rf "$REL/.build"

# ---------------------------------------------------------------------------
# First run only: schema + demo catalogue + generated credentials.
# drizzle-kit push can drop columns on a populated database, so it is gated on
# the live file actually having no tables (a file alone is not proof: `next
# build` can leave an empty one behind).
# ---------------------------------------------------------------------------
DB_TABLES="$(GRO_CHECK_DB="$DATABASE_URL" node - <<'NODE'
const D = require('better-sqlite3');
try {
  const d = new D(process.env.GRO_CHECK_DB, { readonly: true, fileMustExist: true });
  const n = d.prepare("select count(*) as n from sqlite_master where type='table' and name not like 'sqlite_%' and name <> '__drizzle_migrations'").get().n;
  console.log(n);
  d.close();
} catch { console.log(0); }
NODE
)"

if [ ! -f "$DATABASE_URL" ] || [ "${DB_TABLES:-0}" -eq 0 ]; then
  if [ ! -f "$SECRETS" ]; then
    echo "--- first run: generating production credentials into $SECRETS (0600)"
    umask 077
    {
      echo "# Generated $TS by deploy/remote-deploy.sh. chmod 600. Not in git, not in any log."
      echo "SESSION_SECRET=$(openssl rand -hex 32)"
      echo "ADMIN_EMAIL=admin@$APP_ROOT_DOMAIN"
      echo "ADMIN_PASSWORD=$(openssl rand -base64 24 | tr -dc 'a-zA-Z0-9' | cut -c1-14)@$(openssl rand -hex 2)"
      echo "DEMO_PASSWORD=$(openssl rand -base64 24 | tr -dc 'a-zA-Z0-9' | cut -c1-12)$(openssl rand -hex 2)"
    } > "$SECRETS"
    chmod 600 "$SECRETS"
  fi
  echo "--- database missing or has no tables: schema + demo catalogue + one admin"
  # < /dev/null so a tool that wants to ask something fails this deploy loudly
  # instead of hanging the ssh session at 3 a.m.
  npm run db:push < /dev/null
  set -a; . "$SECRETS"; set +a
  # seed.ts refuses to run in production without ADMIN_PASSWORD/DEMO_PASSWORD,
  # and it prints the logins it created — keep that output private.
  NODE_ENV=production npm run db:seed < /dev/null > "$APP_ROOT/data/seed-output.txt" 2>&1
  chmod 600 "$APP_ROOT/data/seed-output.txt"
  echo "    credentials: cat $SECRETS   (then change the admin password at /admin/login)"
else
  echo "--- existing database left untouched ($DB_TABLES tables)"
fi

PREV="$(readlink -f "$CURRENT" 2>/dev/null || true)"
echo "--- previous release: ${PREV:-none}"

start_or_reload() {
  if pm2 describe "$APP_NAME" >/dev/null 2>&1; then
    # Reload from the config file so a changed env entry is picked up;
    # `pm2 reload <name>` keeps the old env.
    pm2 reload "$APP_ROOT/ecosystem.config.cjs" --update-env >/dev/null
  else
    pm2 start "$APP_ROOT/ecosystem.config.cjs" >/dev/null
    pm2 save >/dev/null
  fi
}

healthy() {
  local i code
  for i in $(seq 1 15); do
    code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 4 "http://$APP_BIND_HOST:$APP_PORT/" || echo 000)"
    case "$code" in
      200|302|307) echo "--- health OK (HTTP $code)"; return 0 ;;
    esac
    sleep 2
  done
  echo "--- health FAILED (last HTTP $code)"
  return 1
}

echo "--- switch current -> $TS"
ln -sfn "$REL" "$CURRENT"
start_or_reload

if ! healthy; then
  echo "!!! new release is not serving"
  migrate_uploads_from "$REL"
  if [ -n "$PREV" ] && [ -d "$PREV" ]; then
    ln -sfn "$PREV" "$CURRENT"
    start_or_reload
    if healthy; then
      echo "==> rolled back to $PREV — investigate before redeploying"
      echo "    pm2 logs $APP_NAME --lines 100"
    else
      echo "==> rollback ALSO unhealthy: the old release is still linked, but the app"
      echo "    is down. Check: pm2 logs $APP_NAME --lines 200 ; ls -l $APP_ROOT/data"
    fi
  else
    echo "==> no previous release to fall back to"
  fi
  exit 1
fi

# A receipt written by the OLD release in the minutes between the migration
# above and the symlink flip landed in its own public/uploads. PREV is no longer
# serving, so that directory belongs to the shared one now — and it is the
# release the prune below might delete.
[ -n "$PREV" ] && migrate_uploads_from "$PREV" || true

echo "--- pruning old releases (keeping $KEEP_RELEASES)"
ls -1dt "$APP_ROOT"/releases/*/ 2>/dev/null | tail -n "+$((KEEP_RELEASES + 1))" | while read -r old; do
  [ "$old" = "$PREV/" ] && continue
  rm -rf "$old"
done

rm -f "$TARBALL" "$DEPLOY_TARBALL"
echo "==> deployed $REL"
echo "    app: http://$APP_BIND_HOST:$APP_PORT  (behind Caddy; not public)"
