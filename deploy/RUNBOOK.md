# Grocery app — deploy runbook (Hostinger VPS)

Everything here is specific to this app and to the machine it runs on. Read
§1 before running any command; §8 is the list of things only the owner can do.

## 1. Where it lives

| | |
|---|---|
| Server | `root@189.72.183.121` (Hostinger KVM), key `~/.ssh/nexora_kvm1_ed25519` |
| App directory | `/root/grocery` |
| pm2 process | `grocery` (the ERP is a separate process named `nexora`) |
| Port and interface | `172.17.0.1:3100` — docker0 bridge only, never a public interface |
| Database | `/root/grocery/data/mandi.db` (SQLite, WAL) |
| Receipt photos | `/root/grocery/shared/uploads` |
| Secrets | `/root/grocery/data/deployment-secrets.txt`, mode 0600 |
| Backups | `/root/grocery/backups`, hourly at minute 5, 7 days kept |
| Deploy logs | `/root/grocery/logs/deploy-<utcstamp>.log` |
| Domain requested | `nexorasoftwares.shop` (+ `www`) |
| Reverse proxy | the existing Caddy container `secure-wordpress-nexorabooks-route-caddy-1` |

This box is **shared**: Nexora Books (`172.17.0.1:3000`), WordPress
(`nexorabooks.tech`) and the money-tracker all run on it, and one Caddy
container owns ports 80 and 443 for all of them. Two rules follow from that and
are baked into the scripts: never stop or replace the Caddy container, and never
let a second site block for the same name exist in its config — Caddy refuses a
duplicated block when it rebuilds, which would take the other sites down with it.

## 2. Daily driving

Run from this project folder in Git Bash:

```bash
./deploy/ship.sh            # build on the box, switch, health check, auto-rollback
./deploy/ship.sh --status   # read-only snapshot: releases, pm2, ports, backups, routes
./deploy/ship.sh --route    # make sure the HTTPS route for the domain exists, exactly once
DRY_RUN=1 ./deploy/ship.sh --route   # print the diff it would apply, change nothing
```

Nothing in the repository is used on the server: `ship.sh` tars `app/` (minus
`node_modules`, `.next`, the database, uploads and any `.env*`) and the tar
lands on the box, where `npm ci` and `next build` run. That is deliberate —
`better-sqlite3` compiles a native module, so a Windows build would not load
there.

A deploy never touches `/root/grocery/data` or `/root/grocery/shared`. Each
release is a fresh directory under `releases/<utcstamp>` and `current` is a
symlink that is flipped only after the new build answers its health check; if it
does not, the symlink goes back and pm2 reloads the previous release. Three
releases are kept.

What to expect from a good run:

```
--- npm ci            (compiles better-sqlite3 for linux)
--- next build        (Turbopack, ~40 s on this 1-CPU box)
--- existing database left untouched (12 tables)
--- previous release: /root/grocery/releases/<...>
--- switch current -> <new stamp>
--- health OK (HTTP 200)
==> deployed /root/grocery/releases/<new stamp>
```

## 3. Variables

`deploy/config.sh` holds every value, all prefixed `GROCERY_*`. The prefix is
not decoration: this machine also deploys Nexora Books, whose `deploy/config.sh`
uses plain `DOMAIN` and `APP_ROOT`, and this folder is sometimes open in two
assistant sessions at once. Override any of them for one run without editing:

```bash
GROCERY_DOMAIN=nexorasoftwares.store ./deploy/ship.sh --route
```

## 4. Domains

| Name | Points at | Serves this app? |
|---|---|---|
| `nexorasoftwares.shop` | `2.57.91.91` (Hostinger parking) | not until DNS changes — see §8 |
| `nexorasoftwares.store` | `189.72.183.121` | yes, live now |
| `nexorasoftwares.online` | `189.72.183.121` | no, that is Nexora Books |

Both `.shop` and `.store` (with `www`) have a Caddy block pointing at
`host.docker.internal:3100`, one each, written into the live Caddyfile **and**
into the compose file whose heredoc regenerates it. `.store` was routed by a
second session working on this project on the same day; it is left in place
because it works and is serving, and removing it is a one-line `--route` away if
you want only one public name:

```bash
# to stop serving .store, delete its block in BOTH places, then reload:
docker exec secure-wordpress-nexorabooks-route-caddy-1 caddy reload --config /etc/caddy/Caddyfile
```

**A status code 200 from `.shop` means nothing.** Hostinger's parking page
answers HTTPS with its own valid certificate, so `curl -o /dev/null -w '%{http_code}'`
reads as success while your app is not involved. `ship.sh --route` therefore
checks the HTML for an app marker and separately re-issues the same request
forced to the VPS by IP, which tells you whether the server side is ready and
DNS is the only gap.

## 5. Receipt photos and why the path matters

Admin uploads (weighing photos, UPI screenshots) go to `UPLOAD_DIR`, which
`deploy/ecosystem.config.cjs` sets to `/root/grocery/shared/uploads`.

Two reasons this is not `public/uploads`:

1. `next start` only serves files that existed when the build ran, so a photo
   saved after a deploy was a permanent 404. They are now read from disk by
   `app/src/app/uploads/[name]/route.ts`.
2. A deploy replaces the release directory, and a receipt must outlive it.

Because a filename carries a sequential order-line id, names are guessable, so
the route authorises every read: 401 with no session, 403 for a customer who
does not own that order line, 200 for the owner or a signed-in admin, and
`Cache-Control: private, no-store`. Verified on the live host:

```
1 anonymous  -> 401   4 admin cookie -> 200
2 forged sig -> 401   5 headers      -> image/png, private, no-store, nosniff
3 traversal  -> 404   6 other customer -> 403
```

`tar` excludes must stay anchored. `--exclude=uploads` is unanchored by default
in GNU tar and silently dropped `app/src/app/uploads/` — the route itself — out
of the ship, which is how the first deploy lost it. Same trap in `.gitignore`:
a bare `uploads/` line hides that source directory too.

## 6. Credentials

First deploy on an empty box generates `/root/grocery/data/deployment-secrets.txt`
(0600) with `SESSION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` and
`DEMO_PASSWORD`, then seeds with those values. The passwords in `src/db/seed.ts`
are published in this repository, so seeding a production database without them
refuses to run, and `src/lib/session.ts` refuses to sign or read a session
cookie without `SESSION_SECRET` outside development.

```bash
ssh root@189.72.183.121 cat /root/grocery/data/deployment-secrets.txt
ssh root@189.72.183.121 cat /root/grocery/data/seed-output.txt   # what the seed created
```

Change the admin password at `/admin/login` after the first login. Rotating
`SESSION_SECRET` logs everyone out — replace the line in that file and run
`pm2 reload grocery` from the ecosystem file.

## 7. Backups and restore

`deploy/backup.sh` is installed to `/usr/local/bin/grocery-backup.sh` and runs
hourly at minute 5 (the ERP's job holds minute 0 on a single CPU). It does
`VACUUM INTO` (a consistent copy, safe while the app serves), `PRAGMA
integrity_check`, gzips it, tars `shared/uploads`, and prunes past 7 days.

```bash
ssh root@189.72.183.121 'tail -3 /root/grocery/logs/backup.log'
# 2026-11-30T05:41:48Z backup ok  20261130-054148  db=40K  uploads=4.0K  integrity=ok
```

Restore:

```bash
ssh root@189.72.183.121
pm2 stop grocery
cd /root/grocery
mv data/mandi.db data/mandi.db.broken-$(date +%s)
gunzip -c backups/grocery-<stamp>.db.gz > data/mandi.db
rm -f data/mandi.db-wal data/mandi.db-shm
pm2 start ecosystem.config.cjs
```

Backups are on the same disk as the database. Off-box storage (a nightly copy to
B2/S3) is still to be done — §8.

## 8. Owner actions, in order

1. **DNS for `nexorasoftwares.shop`** — Hostinger hPanel → Domains → that domain
   → DNS Zone: change record `@` type `A` from `2.57.91.91` to `189.72.183.121`.
   Leave `www` as a CNAME to the apex. TTL is small, so this propagates in
   minutes. Caddy issues the Let's Encrypt certificate on the first request that
   arrives with that name; nothing has to be run on the server afterwards.
   Verify with `./deploy/ship.sh --route`.
2. Harden SSH on the box before the customer list grows: key-only logins
   (`PasswordAuthentication no` in `/etc/ssh/sshd_config`, keep the port and the
   existing key) and a fresh root password on record. This repository is public
   and names the host, so treat any password-based access as known about.
3. Add off-box backup storage for `/root/grocery/backups`.
4. In `/admin/settings`: replace the placeholder business name (Mandi Direct),
   UPI id, GSTIN and phone before taking real orders.
5. Change the seeded admin password after first login.
6. Decide whether `nexorasoftwares.store` should keep serving this app (§4).
7. Delete the duplicate public repository `skmurthy1/mandi-direct` (Settings →
   Danger Zone) — only the owner can do that.

## 9. When something is wrong

| Symptom | Look at |
|---|---|
| Domain shows a Hostinger parking page | DNS, not the app. §4, §8.1 |
| 502 from Caddy | `pm2 ls`, `pm2 logs grocery --lines 100`, then `ss -ltn \| grep 172.17.0.1:3100` |
| Certificate error on a name that should be live | `docker logs <caddy> 2>&1 \| grep -i <domain>` — issuance happens after DNS arrives |
| Other sites broke after a route change | duplicate block: `--route` deduplicates and re-validates; check `caddy validate` inside the container |
| `Another next build process is already running` | two `ship.sh` runs at once; the `.deploy.lock` flock now prevents it — let the first finish |
| Build dies with `Symlink data/... could not be resolved` | a release grew a `data` symlink; state must be passed by env path only |
| Deploy stopped mid-build | read `/root/grocery/logs/deploy-*.log` on the box — do not trust a local pipe through `tail`, it hides the exit code |
| App is down after a reboot | `pm2 resurrect` (a `pm2 save` runs at each first start), then `pm2 ls` |

**If another assistant session has this project open, close it before
deploying.** Two sessions raced here once: one rewrote `deploy/config.sh` to a
different domain mid-flight, and the other's deploy interleaved with this one's
build. The locks and the `GROCERY_*` prefixes make a race loud instead of
silent, but they do not make two intents agree.
