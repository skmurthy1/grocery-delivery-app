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
| Domain | **`https://nexorasoftwares.shop`** — live since 2026-11-30, Let's Encrypt certificate valid to 2027-02-28; `www` answers too |
| Interim alias | `https://grocery.189-72-183-121.sslip.io` — still routed to this app as a fallback, see §8 item 6 |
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
GROCERY_DOMAIN=grocery.189-72-183-121.sslip.io WWW=0 ./deploy/ship.sh --route
```

Never use `GROCERY_DOMAIN=nexorasoftwares.store` — that is Pooja Sethu's address
(§4), and routing it here takes their site down.

## 4. Domains — and the other project on this box

| Name | Points at | What it serves |
|---|---|---|
| `nexorasoftwares.shop` | `189.72.183.121` | **this app** — primary address, real certificate since 2026-11-30 |
| `grocery.189-72-183-121.sslip.io` | `189.72.183.121` | **this app**, kept as a fallback until the owner no longer needs it (§8 item 6) |
| `www.nexorasoftwares.shop` | `189.72.183.121` | routed to this app, own certificate, `CNAME www → apex` |
| `nexorasoftwares.store` | `189.72.183.121` | **the Pooja Sethu project** (`/root/pooja`, pm2 `pooja`, port 3200) — not this app |
| `nexorasoftwares.online` | `189.72.183.121` | Nexora Books (the GST/ERP app) |

The last two rows are the reason this section exists. The grocery app and Pooja
Sethu are separate businesses sharing one box, one Caddy and one IP, and at one
point a route change pointed `.store` — Pooja Sethu's own address — at the
grocery app's port 3100. That is undone: `.store` is back on 3200 and untouched,
`.shop` and the sslip alias are the only names routed to 3100, one block each, in
the live Caddyfile **and** in the compose file whose heredoc regenerates it.
`ship.sh --status` now prints every hostname routed to 3100, so a foreign block
shows up on one read instead of being discovered by a customer.

`grocery.189-72-183-121.sslip.io` is a temporary entry point, not a brand.
sslip.io is a public wildcard service: `anything.<dashed-ip>.sslip.io` resolves to
that IP by design, so Caddy could obtain a trusted certificate for it without
waiting on DNS. Use it to test on a phone or a colleague's laptop today, and take
it out once `.shop` answers (see §8.6). It has no `www` sibling: `WWW=0` avoids
issuing a second certificate for a name nobody types.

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

The admin **email** is not a secret and is what you type in the login box: on this
deployment it is `admin@nexorasoftwares.shop`. The seeded row originally read
`admin@nexorasoftwares.store`, because the seed derived it from whatever
`GROCERY_DOMAIN` was at the time and the Pooja Sethu session's value was in force
that morning (§4). Both the database row and `ADMIN_EMAIL` in the secrets file
were corrected on 2026-11-30; `UPDATE admin_users SET email=...` is the way to
move it again if the published hostname ever changes, because `db:seed` only ever
runs against an empty database.

## 7. Backups and restore

`deploy/backup.sh` is installed to `/usr/local/bin/grocery-backup.sh` and runs
hourly at minute 5 (the ERP's job holds minute 0 on a single CPU). It does
`VACUUM INTO` (a consistent copy, safe while the app serves), `PRAGMA
integrity_check`, gzips it, tars `shared/uploads`, and prunes past 7 days.

```bash
ssh root@189.72.183.121 'tail -3 /root/grocery/logs/backup.log'
# 2026-11-30T06:13:01Z backup ok  20261130-061301  db=40K  uploads=skipped  integrity=ok
```

Read that line as three separate facts. `logs/backup.log` does not exist until
cron has actually fired, so a missing file means the job has not run yet — not
that it is broken; the deploy that installs the crontab line runs *after* minute
5, so the first scheduled backup is the next hour. `uploads=skipped` means
`shared/uploads` is empty, which is normal before the first weighing photo, and
is why an archive made at a time when receipts existed shows `uploads=4.0K`.
`integrity=ok` is the part that matters: it is `PRAGMA integrity_check` on the
copy, so a restored database is a readable one.

Confirmed on 2026-11-30 with a one-shot crontab entry at 06:13, which produced
the line above, and the hourly line restored in the same session
(`crontab -l | grep grocery-backup` should show exactly `5 * * * *`).

**The line can disappear through no fault of this app.** Found at 06:37 the same
day: `crontab -l` held only the ERP's minute-0 job, and `/root/grocery/logs/backup.log`
stopped at 06:13 — a job belonging to another project on this box had rewritten
root's whole crontab instead of editing its own line. Nothing here was broken;
the backup simply stopped being scheduled. Check it as part of any review:

```bash
ssh root@189.72.183.121 'crontab -l | grep -n backup.sh'
# want two lines: minute 0 = nexora, minute 5 = grocery
```

If the grocery line is missing, re-run `./deploy/ship.sh` (its deploy script
reinstalls the line and leaves every other line alone) or install it by hand with
the exact line in §7 above. Do not "fix" it by writing a crontab that contains
only the grocery line — that is how the other job got lost.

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

1. ~~DNS for `nexorasoftwares.shop`~~ — **done by the owner on 2026-11-30**; the
   `A @` row now reads `189.72.183.121` with TTL 300 and both names serve this app.
   The step that is worth remembering for the next domain is what happened *after*
   DNS moved. `https://nexorasoftwares.shop` kept failing for tens of minutes even
   though the record resolved, because Caddy had accumulated ~13 failed ACME
   attempts while the name still pointed at Hostinger parking, and the `tls.obtain`
   manager was sleeping on a 1800-second retry timer. A plain `caddy reload` does
   **not** reset that backoff — the sleeping attempt survives a reload of the same
   config. What works is a config change that removes the site, then puts it back:

   ```bash
   docker cp $CADDY:/etc/caddy/Caddyfile /tmp/cf.orig
   # /tmp/cf.noshop = the same file with only the `.shop, www` block deleted
   docker exec $CADDY caddy validate --config /tmp/cf.noshop --adapter caddyfile  # always validate first
   docker exec $CADDY caddy reload --config /tmp/cf.noshop --adapter caddyfile
   docker exec $CADDY caddy reload --config /etc/caddy/Caddyfile   # restore, immediately
   ```

   The second reload re-registers the name and the obtain starts from scratch; both
   certificates were issued within about two seconds of it. Never restart the
   container to achieve this. Also note that `CADDY=x ssh host 'bash -s' <<'E'`
   does **not** forward `x` — pass it as an argument (`ssh host "bash -s" "$CADDY"`)
   and read `$1` inside, otherwise `${CADDY:?}` aborts the script before it changes
   anything (it did, harmlessly, on the first attempt at this).
   Verify with `./deploy/ship.sh --route`, and remember that a 200 from
   `2.57.91.91` means nothing: the parking page answers HTTPS 200 with its own
   certificate, so check the `<title>`, not the status code.
2. Harden SSH on the box before the customer list grows: key-only logins
   (`PasswordAuthentication no` in `/etc/ssh/sshd_config`, keep the port and the
   existing key) and a fresh root password on record. This repository is public
   and names the host, so treat any password-based access as known about.
3. Add off-box backup storage for `/root/grocery/backups`.
4. In `/admin/settings`: replace the placeholder business name (Mandi Direct),
   UPI id, GSTIN and phone before taking real orders.
5. Change the seeded admin password after first login.
6. Delete (or keep on purpose) the interim
   `grocery.189-72-183-121.sslip.io` block. `nexorasoftwares.shop` answers as this
   app, so the alias is no longer needed — it is left in place only as a
   no-DNS-dependency fallback, and it exposes the box IP in the address, so take it
   out when the owner is comfortable doing without it. `--route` only ever *adds* a name, so
   this is a two-place deletion, and both places matter:

   ```bash
   ssh root@189.72.183.121
   docker cp secure-wordpress-nexorabooks-route-caddy-1:/etc/caddy/Caddyfile /tmp/C
   # /tmp/C: delete the whole `grocery.189-72-183-121.sslip.io { ... }` block
   docker cp /tmp/C secure-wordpress-nexorabooks-route-caddy-1:/etc/caddy/Caddyfile
   docker exec secure-wordpress-nexorabooks-route-caddy-1 \
     caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile   # before reloading
   docker exec secure-wordpress-nexorabooks-route-caddy-1 \
     caddy reload --config /etc/caddy/Caddyfile
   # and the same block in the file that regenerates it, or it returns on recreate:
   vi /docker/secure-wordpress-nexorabooks-route/docker-compose.yml
   ./deploy/ship.sh --status   # expect: nothing routed to 3100 except .shop and www
   ```

   Do not stop or restart the Caddy container while doing it — the ERP, Pooja
   Sethu, WordPress and the tracker all ride on it.
7. ~~Delete the duplicate public repository `skmurthy1/mandi-direct`~~ — **there
   is nothing to delete, and do not delete what the old name now points at.**
   Checked through the GitHub API on 2026-11-30: `mandi-direct` is not a
   repository, it is a rename redirect (id 1477385228) that now resolves to
   `skmurthy1/pooja-setu` — the *other* business on this box, whose code and
   deploy kit live there. This app's only repository is
   `skmurthy1/grocery-delivery-app` (id 1477385534). Deleting the target would
   take the Pooja Sethu project's source down, not tidy up this one.

## 9. When something is wrong

| Symptom | Look at |
|---|---|
| | Domain shows a Hostinger parking page | DNS, not the app. §4, §8 item 1 |
| 502 from Caddy | `pm2 ls`, `pm2 logs grocery --lines 100`, then `ss -ltn \| grep 172.17.0.1:3100` |
| 502 **and** `grocery` is simply absent from `pm2 ls`, nothing listening on 3100 | another project's session rebuilt pm2 from a dump saved before this app existed, so `resurrect` started the ERP and Pooja Sethu and left this one out. It happened on 2026-11-30 between 06:07 and 06:37, in the same window that lost the cron line (§7). Fix: `cd /root/grocery && pm2 start ecosystem.config.cjs && pm2 save`, then `curl -s -o /dev/null -w '%{http_code}\n' http://172.17.0.1:3100/` should be 200. The `pm2 save` is the part that stops a future resurrect repeating it — without it the dump still does not know about this app |
| Checkout fails and the cart empties with no order | duplicate `order_no`. `select order_no from orders where order_no like 'MD<today>-%';` — since the fix the number is the day's highest sequence plus one, taken inside the insert transaction; an older release still counts rows and walks into a number that exists |
| Someone else's site shows this app, or the reverse | two projects, one box: `--status` prints every name routed to 3100 and what each resolves to (§4) |
| Certificate error, or HTTPS hangs on a name whose DNS is already correct | `docker logs <caddy> 2>&1 \| grep -i <domain>` — issuance happens after DNS arrives. If the log shows `"msg":"will retry"` with a large `retrying_in`, the obtain manager is asleep on failures recorded *before* the DNS moved, and a plain reload will not wake it: reload a config with that site block removed, then reload the real one (§8 item 1) |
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
