#!/usr/bin/env bash
# ============================================================================
# The values every grocery deploy script shares. Override any of them in the
# environment without editing this file:
#
#   GROCERY_APP_ROOT=/root/grocery2 ./deploy/ship.sh
#
# They are prefixed GROCERY_* on purpose. This project folder is open in more
# than one assistant session at a time, and the same machine also deploys Nexora
# Books, whose deploy/config.sh uses plain DOMAIN / APP_ROOT names. A generic
# variable picked up from another run's environment silently ships this app to
# the wrong hostname; a prefixed one cannot.
#
# Why these values: the box at 189.72.183.121 is not dedicated to this app. It
# already runs Nexora Books (pm2 `nexora`, 172.17.0.1:3000), a WordPress site
# and a money-tracker, all fronted by ONE Caddy container that owns 80/443. So
# this app gets its own directory, its own pm2 name and its own port, and never
# touches anything that is already serving.
# ============================================================================

GROCERY_SSH_TARGET="${GROCERY_SSH_TARGET:-root@189.72.183.121}"
GROCERY_SSH_KEY="${GROCERY_SSH_KEY:-$HOME/.ssh/nexora_kvm1_ed25519}"

GROCERY_APP_ROOT="${GROCERY_APP_ROOT:-/root/grocery}"
# pm2 process name. `nexora` is the ERP; do not reuse it.
GROCERY_APP_NAME="${GROCERY_APP_NAME:-grocery}"
GROCERY_PORT="${GROCERY_PORT:-3100}"
# docker0 bridge only — the public interfaces stay Caddy's. Verified closed by
# deploy/RUNBOOK.md §5 after every route change.
GROCERY_BIND_HOST="${GROCERY_BIND_HOST:-172.17.0.1}"

# The hostname this app is published on. The owner asked for nexorasoftwares.shop
# on 2026-11-30, and its @ A record still points at Hostinger parking (2.57.91.91),
# so the app is reachable today through the interim name
# grocery.189-72-183-121.sslip.io (RUNBOOK §4; take it out once .shop answers).
# nexorasoftwares.store belongs to the separate Pooja Sethu project on this box —
# routing it here would take their site down, so never point GROCERY_DOMAIN at it.
GROCERY_DOMAIN="${GROCERY_DOMAIN:-nexorasoftwares.shop}"

GROCERY_KEEP_RELEASES="${GROCERY_KEEP_RELEASES:-3}"

# The shared reverse proxy. caddy-route.sh writes the site block here and in the
# compose file, because the container regenerates /etc/caddy/Caddyfile from that
# heredoc every time it is recreated.
GROCERY_CADDY_CONTAINER="${GROCERY_CADDY_CONTAINER:-secure-wordpress-nexorabooks-route-caddy-1}"
GROCERY_CADDY_COMPOSE="${GROCERY_CADDY_COMPOSE:-/docker/secure-wordpress-nexorabooks-route/docker-compose.yml}"
