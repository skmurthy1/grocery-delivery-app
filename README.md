# Grocery delivery app — direct-to-venue bulk grocery and event ration supply

Working brand: **Mandi Direct** (placeholder).

A procurement-and-delivery business for caterers and families hosting weddings, receptions and ceremonies, with a web app as its trust layer. The idea: buy from the wholesale market (mandi) the way professional caterers already do, then show the customer the market rate, the service fee and the weighing, as separate lines on the bill.

This repository holds the whole project package: the working Next.js app, the business blueprint, the financial model and the pitch deck.

**Heads-up on the documents in this repo.** `docs/business-blueprint.md`, `financial-model.xlsx` and `pitch-deck.pptx` contain the pricing strategy, unit economics, break-even figures and the funding ask for a business in planning. They are here because this repo is a project record, not because the plan is licensed for reuse. See [Licence](#licence-not-a-licence-for-the-business-plan).

---

## Screens

| Today's mandi prices | Event estimator |
|---|---|
| ![Price board with market rate, delivered rate and 7-day trend](docs/screenshots/prices.png) | ![Event estimator with menu, guest count and estimated bill](docs/screenshots/estimator.png) |

## What the app does

| Area | What it does |
|---|---|
| Today's prices | Search, category filter, market rate next to your rate, 7-day trend, per-quintal view, compare against recorded retail quotes, add to cart |
| Event estimator | Pick a menu and guest count, get quantities and a bill estimate, add the whole list to the cart |
| Cart and checkout | Quantities, event date, delivery slot, address, advance shown before ordering |
| Orders | Status steps, bill with market rate and your rate per line, weight-proof photos, UPI payment link and payment history |
| Admin: prices | Bulk update of each morning's mandi rates per city; delivered rate derived automatically |
| Admin: orders | Status flow, confirm or reject reported payments, record a payment, upload a weighing photo per line |
| Admin: items, customers, settings | Catalogue, customer credit terms, fee and delivery settings, UPI id |

The server re-prices every line when an order is placed, so the browser never decides the bill.

## Pricing rules

One module (`src/lib/pricing.ts`) backs every page:

1. **Delivered rate** = mandi rate x (1 + category markup). Defaults: staples 5%, oils and ghee 6%, dairy 9%, meat and fish 10%, spices 8%, packaged and dry fruits 10%, disposables 12%, vegetables and fruit 14%.
2. **Service fee** = 6% of items value (admin setting).
3. **Delivery** = flat Rs 1,500, free above Rs 50,000 (admin setting).
4. **GST** per line at the item's rate, plus 18% on the fee and delivery charge, split into CGST and SGST.

Dry goods lock at the rate when the order is placed. Fresh items are confirmed on the delivery morning within a capped variation, and the app says so on the line.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Drizzle ORM · better-sqlite3.

SQLite is a single file, so there is no database server to install. Server actions handle every write, and the pricing module is the only place the bill is computed.

## Run it

Requires Node.js 20 or newer. The Next.js app lives in `app/`, so run every command from there.

```bash
cd app
npm install
npm run db:push     # create the SQLite file and tables
npm run db:seed     # demo city, 96 items, 14 days of price history, menus, customers, orders
npm run dev         # http://localhost:3000
```

`npm run dev -- -p 3100` starts it on another port if 3000 is busy. All scripts: `dev`, `build`, `start`, `lint`, `typecheck`, `db:push`, `db:seed`.

### Demo logins (seed data, not real accounts)

| Role | Login | Password |
|---|---|---|
| Customer — caterer (credit terms, 30% advance) | 9876500011 | `demo1234` |
| Customer — family function | 9876500012 | `demo1234` |
| Customer — hostel/institution (100% advance) | 9876500013 | `demo1234` |
| Customer — cook (Rs 25,000 credit limit) | 9876500014 | `demo1234` |
| Admin | admin@mandidirect.in | `Mandi@2026` |

These are the values `npm run db:seed` uses when you run it on your own machine.
A seeded database is what a reviewer or a demo visitor sees, so the passwords are
published here on purpose. The deployed box does not use them: `db:seed` in
production refuses to run without `ADMIN_PASSWORD` and `DEMO_PASSWORD`, and the
values it was given are kept in the server's secrets file (`deploy/RUNBOOK.md`
§6 says where).

### Before anyone uses it outside your machine

- Set `SESSION_SECRET`. `src/lib/session.ts` refuses to sign or read a session cookie without it outside development, so a production start without the variable fails loudly instead of accepting a forged cookie.
- Change the seeded admin password and the customer demo passwords; `db:seed` creates them in every fresh database, and in production it now requires `ADMIN_PASSWORD` and `DEMO_PASSWORD` rather than using the published defaults.
- The UPI id in admin settings is a placeholder. Payments in this build are a UPI deep link plus manual confirmation by admin, not a gateway.

## Deploy it

`deploy/` holds the scripts for the Hostinger VPS this project runs on: `ship.sh`
(builds on the box, flips a release symlink, health-checks, rolls back on
failure), `caddy-route.sh` (the HTTPS route), `backup.sh` (hourly SQLite +
receipt-photo backup) and `remote-deploy.sh` / `ecosystem.config.cjs`.
`deploy/RUNBOOK.md` documents the layout, the credentials file, what a good run
looks like and the owner-only steps.

```bash
./deploy/ship.sh            # deploy
./deploy/ship.sh --status   # read-only snapshot
```

It assumes the topology described in the runbook (shared Caddy, pm2, SQLite on
disk) — on a different host, read `deploy/config.sh` first and change the values
there.

## Repository layout

```
app/                     the Next.js application
  src/app/               pages, admin area and server actions
    uploads/[name]/      serves receipt photos from disk, per-session authorised
  src/db/                schema, connection, seed script
  src/lib/               pricing, queries, sessions, upload paths, data helpers
  data/                  SQLite file (not committed)
  public/uploads/        receipt photos on your own machine (not committed)
deploy/                  ship.sh, caddy-route.sh, backup.sh, RUNBOOK.md
docs/business-blueprint.md   the plan: market, segments, pricing, operations, compliance, city tiers
docs/screenshots/            the three product screens used in the deck
financial-model.xlsx         assumptions, unit economics, break-even, 24-month P&L, city tiers, sensitivity
pitch-deck.pptx              13-slide presentation built from the model
```

## What is not built yet

Purchase entry against weigh slips, route planning and delivery run sheets, GST tax invoice printout and e-way bill data, credit ledger with ageing, a delivery staff app with proof of delivery, a payment gateway, and a local-language interface. These are the items the roadmap in the blueprint schedules after the first paying customers.

## Compliance notes

The FSSAI tier, GST treatment of fresh produce versus packaged staples, e-way bill thresholds, Legal Metrology packing declarations and APMC agent rules are written up in `docs/business-blueprint.md`. The HSN codes and GST rates in the seed data are illustrative. Confirm all of it with a local CA before invoicing real customers.

## Licence: not a licence for the business plan

The code has no licence file, so no reuse rights are granted. All rights are reserved by the project owner. If you reached this repository by mistake, or want to use or fork it, open an issue or contact the owner first — the accompanying documents describe a business in planning.
