#!/usr/bin/env bash
# ============================================================================
# Runs ON the server (ship.sh --route sends it). Ensures EXACTLY ONE HTTPS route
# for this app's domain in the Caddy container that already fronts Nexora Books,
# WordPress and the money-tracker on 80/443.
#
# Idempotent and self-correcting: run it ten times, or run it after a hand edit
# left a duplicate, and you get the same single block. That matters more than it
# sounds — Caddy refuses a duplicated site block when it adapts the Caddyfile,
# and this container rebuilds its config from a heredoc on every recreate. A
# duplicate written today is an outage scheduled for the next restart of a proxy
# that also serves the owner's other sites.
#
# Two places must be written, and that is the whole point of this script:
#   1. the LIVE /etc/caddy/Caddyfile inside the container, then `caddy reload`
#      — immediate, zero downtime, no container restart, so the other sites keep
#      their connections and their certificates.
#   2. the heredoc in $CADDY_COMPOSE that GENERATES that file — without this,
#      the next `docker compose up -d` or an unattended recreate silently drops
#      the route and the domain goes 502.
#
# The container is never stopped, restarted or replaced here.
# ============================================================================
set -euo pipefail

DOMAIN="${DOMAIN:?DOMAIN is required (ship.sh passes it from deploy/config.sh)}"
APP_PORT="${APP_PORT:-3100}"
# Set WWW=0 for a hostname that has no www sibling — an sslip.io interim name,
# for instance, where "www." would only be a second certificate to issue.
WWW="${WWW:-1}"
CADDY_CONTAINER="${CADDY_CONTAINER:-secure-wordpress-nexorabooks-route-caddy-1}"
CADDY_COMPOSE="${CADDY_COMPOSE:-/docker/secure-wordpress-nexorabooks-route/docker-compose.yml}"

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

exec 9> "${APP_LOCK:-/root/grocery}/.caddy-route.lock"
flock -n 9 || { echo "!!! another route change is running — not racing it" >&2; exit 1; }

# --- the one block this app needs ------------------------------------------
if [ "$WWW" = 1 ]; then
  HOSTS="$DOMAIN, www.$DOMAIN"
else
  HOSTS="$DOMAIN"
fi
cat > "$WORK/block" <<EOF
$HOSTS {
	header {
		Strict-Transport-Security "max-age=31536000; includeSubDomains"
		X-Content-Type-Options "nosniff"
		Referrer-Policy "same-origin"
	}
	reverse_proxy host.docker.internal:$APP_PORT
}
EOF

# --- ensure_block.py: drop every block for DOMAIN, append exactly one --------
cat > "$WORK/ensure_block.py" <<'PY'
import sys

path, domain, block_file, mode = sys.argv[1:5]
block = open(block_file, encoding="utf-8").read().rstrip("\n").split("\n")


def rewrite(lines):
    """Drop every site block that serves DOMAIN, then append exactly one."""
    out, i, removed = [], 0, 0
    while i < len(lines):
        stripped = lines[i].strip()
        if stripped.endswith("{") and not stripped.startswith("#"):
            addrs = [a.strip() for a in stripped[:-1].rstrip().split(",")]
            if domain in addrs or "www." + domain in addrs:
                depth = stripped.count("{") - stripped.count("}")
                i += 1
                while i < len(lines) and depth > 0:
                    depth += lines[i].count("{") - lines[i].count("}")
                    i += 1
                removed += 1
                while out and out[-1].strip() == "":
                    out.pop()
                continue
        out.append(lines[i])
        i += 1
    while out and out[-1].strip() == "":
        out.pop()
    pad = ""
    if mode == "heredoc":
        # the Caddyfile lives inside a YAML block scalar: match its indentation
        anchor = next((l for l in out if l.strip().endswith("{")), "")
        pad = anchor[: len(anchor) - len(anchor.lstrip())]
    return out + [""] + [pad + b for b in block], removed


src = open(path, encoding="utf-8").read().split("\n")
if mode == "heredoc":
    start = next((i for i, l in enumerate(src) if "<<'EOF'" in l), None)
    if start is None:
        sys.exit("no Caddyfile heredoc in %s — refusing to guess where the routes live" % path)
    end = next((i for i in range(start + 1, len(src)) if src[i].strip() == "EOF"), None)
    if end is None:
        sys.exit("unterminated heredoc in %s" % path)
    body, removed = rewrite(src[start + 1:end])
    out = src[: start + 1] + body + src[end:]
else:
    out, removed = rewrite(src)

open(path, "w", encoding="utf-8").write("\n".join(out).rstrip("\n") + "\n")
print("%s: removed %s old block(s), wrote 1" % (domain, removed))
PY

echo "==> caddy container: $CADDY_CONTAINER"
docker ps --format '{{.Names}}' | grep -qx "$CADDY_CONTAINER" || {
  echo "!!! $CADDY_CONTAINER is not running — check 'docker ps' for the real proxy; do not start a second one" >&2
  exit 1
}

# ---------------------------------------------------------------------------
# 1. live config
# ---------------------------------------------------------------------------
echo "--- live Caddyfile"
docker exec "$CADDY_CONTAINER" cat /etc/caddy/Caddyfile > "$WORK/live"
cp "$WORK/live" "$WORK/live.orig"
python3 "$WORK/ensure_block.py" "$WORK/live" "$DOMAIN" "$WORK/block" plain
if cmp -s "$WORK/live" "$WORK/live.orig"; then
  echo "    already correct — nothing reloaded"
elif [ "${DRY_RUN:-0}" = 1 ]; then
  echo "    (dry run) would change:"; diff -u "$WORK/live.orig" "$WORK/live" | sed -n '1,40p'
else
  docker cp "$WORK/live" "$CADDY_CONTAINER:/etc/caddy/Caddyfile"
  if ! docker exec "$CADDY_CONTAINER" caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1; then
    echo "!!! did not validate — restoring the previous Caddyfile, nothing reloaded" >&2
    docker cp "$WORK/live.orig" "$CADDY_CONTAINER:/etc/caddy/Caddyfile"
    docker exec "$CADDY_CONTAINER" caddy reload --config /etc/caddy/Caddyfile || true
    exit 1
  fi
  docker exec "$CADDY_CONTAINER" caddy reload --config /etc/caddy/Caddyfile
  echo "    reloaded (validated; no container restart, other sites untouched)"
fi

# ---------------------------------------------------------------------------
# 2. the compose heredoc that regenerates it
# ---------------------------------------------------------------------------
echo "--- compose file: $CADDY_COMPOSE"
cp "$CADDY_COMPOSE" "$WORK/compose"
python3 "$WORK/ensure_block.py" "$WORK/compose" "$DOMAIN" "$WORK/block" heredoc
docker compose -f "$WORK/compose" config >/dev/null   # never install what does not parse
if cmp -s "$WORK/compose" "$CADDY_COMPOSE"; then
  echo "    already correct"
elif [ "${DRY_RUN:-0}" = 1 ]; then
  echo "    (dry run) would change:"; diff -u "$CADDY_COMPOSE" "$WORK/compose" | sed -n '1,40p'
else
  cp "$CADDY_COMPOSE" "$CADDY_COMPOSE.bak-$(date -u +%Y%m%d%H%M%S)"
  cp "$WORK/compose" "$CADDY_COMPOSE"
  echo "    updated (YAML validated, timestamped backup kept beside it)"
fi

echo
echo "==> $HOSTS -> host.docker.internal:$APP_PORT, exactly once, in both places"
echo "    certificate is issued on the first HTTPS request once DNS points here."
