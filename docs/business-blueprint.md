# Direct-to-venue bulk grocery and event ration delivery: business blueprint

Working brand: **Mandi Direct** (placeholder until you choose a name).

All rupee figures are planning estimates made without quotes from your city. Replace them with real numbers before spending money. Compliance points must be confirmed with a local CA.

---

## 1. Verdict

The pain is real, but narrower than "everyone is cheated", and the margin is thin. This works as a dependable local procurement-and-delivery business, with the app as its trust layer. It is hard to run as a pure app or technology business.

Three things decide whether it survives: repeat customers between wedding seasons, control of credit, and control of your own buying team.

---

## 2. What is really happening in the market

- **Part of the middleman margin pays for real work.** Middlemen aggregate small lots, grade, transport, give credit and absorb spoilt stock.
- **Part of it is genuine overcharging.** Short weights, opaque lump-sum bills and kickbacks from vendors to cooks are common.
- **Professional caterers already buy from mandis.** The buyers who overpay are families hosting at home, small or new caterers, and people far from a wholesale market.

So the promise that holds up is not "we are cheaper than everyone". It is "you see the market rate, you see our fee, and you see the weighing".

---

## 3. Who to sell to

| Segment | Role in the business |
|---|---|
| Small and mid-size caterers | Anchor customers, repeat orders |
| Hostels, tiffins, PGs, canteens, small restaurants | Recurring revenue between wedding seasons |
| Families hosting weddings, receptions and ceremonies at home | High ticket, seasonal |
| Cooks and event managers | Referral channel |

Weddings are seasonal. The recurring customers are what keep the business alive between peaks.

---

## 4. Pricing model

Show the mandi or distributor cost, the service fee and the delivery charge as separate lines, instead of a hidden markup. This matches the "no one is cheating you" promise and is hard for competitors to attack.

Typical headroom over the mandi rate is 4 to 6 percent on staples, 6 to 10 percent on packaged goods, and 12 to 18 percent on vegetables and fruit.

### How the app prices a bill

The app uses one pricing rule for every page:

1. **Delivered rate** = mandi rate × (1 + category markup). Default markups: staples 5%, oils and ghee 6%, dairy 9%, meat and fish 10%, spices 8%, packaged and dry fruits 10%, disposables 12%, vegetables and fruit 14%.
2. **Service fee** = 6% of the items value (default setting).
3. **Delivery** = flat Rs 1,500, free on bills above Rs 50,000 (default setting).
4. **GST** per line at the item's rate, plus 18% on the service fee and delivery charge, split equally into CGST and SGST.

Dry goods are locked at the rate at order time. Fresh items are confirmed on the delivery morning within a capped variation, and the app says so.

### Two pricing choices, and what each earns

On the seeded catalogue a typical event basket carries about **10.4% markup over mandi cost**. With the 6% service fee, the business takes about **15% of the sale value** before delivery costs.

| Per large event, about Rs 1,50,000 of goods at delivered rates | App defaults (markup + 6% fee) | Pass-through model (mandi cost + 8% fee) |
|---|---|---|
| Mandi cost | Rs 1,35,870 | Rs 1,50,000 of goods billed at about Rs 1,62,000 |
| Markup income | Rs 14,130 | none |
| Service fee | Rs 9,000 | Rs 12,000 |
| Delivery fee | Rs 0 (free above Rs 50,000) | Rs 1,500 |
| Vehicle, fuel, loading, labour | minus Rs 6,500 | minus Rs 6,500 |
| Wastage and shortfall at 1.5% of cost | minus Rs 2,038 | minus Rs 2,200 |
| **Contribution** | **about Rs 14,600 (9.7% of sale)** | **about Rs 4,800 (3% of sale)** |

The pass-through model is easier to defend as "true wholesale price". The app default earns more but prices a caterer about 15% above the mandi. This is your main commercial decision. The financial model is built on the app defaults and lets you change both numbers.

---

## 5. Operations

- **Buying:** use licensed commission agents for fresh produce. Buy rice, dal, oil, ghee, sugar and flour from millers and distributors, because these are the bulk of the bill.
- **Delivery:** pre-dawn slots (4 am to 8 am), because venue kitchens start early.
- **Weight proof:** photograph every weighing, seal crates, and bill against weigh slips. This is the strongest answer to the "cheated" feeling. The app has a photo slot on every order line.
- **Payment:** 50% advance from new customers and families, and credit limits for known caterers. Mandi purchases are cash, so unpaid credit is the fastest way to fail.
- **Internal theft:** two people on every purchase, daily cash reconciliation, and rotation of agents. Your own buyer taking kickbacks is the most likely leak.
- **GST and competitiveness:** GST collected from the customer is passed on, so it is not a cost to you. But where you buy from sellers who give no tax invoice, the customer still pays GST on your bill and gets no benefit. That makes taxable items about 5% less competitive against an unregistered mandi purchase. Prefer invoiced suppliers for taxable goods where the price allows.

---

## 6. Compliance (confirm each with a local CA)

- **FSSAI:** from 1 April 2026, basic registration covers turnover up to Rs 1.5 crore, a State licence up to Rs 50 crore, and a Central licence above that.
- **GST:** fresh produce and loose unbranded grains and pulses are nil-rated. Most pre-packaged staples and edible oils are 5 percent, and ghee and butter are 6 percent. HSN codes and rates in the app's seed data are illustrative.
- **E-way bill:** required for consignments above Rs 50,000 in most states.
- **Re-packing:** if you pack loose goods yourself, you become a packer under the Legal Metrology rules, with net quantity and MRP declarations.
- **APMC:** check your state's Act and trade through licensed agents in year one.
- **Scales:** weighing scales must be verified and stamped.
- **Retail comparisons:** show a retail reference only where you have a recorded quote. Invented strike-through prices can be treated as misleading advertising.

---

## 7. The app

### What is built (in `app/`)

| Area | What it does |
|---|---|
| Today's prices | Search, category filter, market rate next to your rate, 7-day trend, per-quintal view, compare with recorded retail quotes, add to cart |
| Event estimator | Pick a menu and guest count, get quantities and a bill estimate, add the whole list to the cart |
| Cart and checkout | Quantities, event date, delivery slot, address, advance shown before ordering |
| Orders | Status steps, bill with market rate and your rate per line, weight-proof photos, UPI payment link and payment history |
| Admin: prices | Bulk update of each morning's mandi rates per city, delivered rate derived automatically |
| Admin: orders | Status flow, confirm or reject reported payments, record a payment, upload weighing photo per line |
| Admin: items, customers, settings | Catalogue, customer credit terms, fee and delivery settings, UPI id |

The server re-prices every line when an order is placed, so the browser never decides the bill.

### Still to build

1. Purchase entry against weigh slips, so cost per order is recorded automatically.
2. Route planning and delivery-run sheets.
3. GST tax invoice printout and e-way bill data.
4. Credit ledger with ageing and reminders.
5. Delivery staff app with proof-of-delivery.
6. Payment gateway (the current flow is a UPI link plus manual confirmation).
7. Local-language interface.

---

## 8. City tier playbook

The business is the same in every city. What changes is who the customer is, how far the truck travels, and how much fee the market accepts. All figures are planning estimates.

| | Tier 1 (over 40 lakh people) | Tier 2 (5 to 40 lakh) | Tier 3 (under 5 lakh) |
|---|---|---|---|
| **Fit** | Workable, hardest | Best fit | Only from a nearby tier-2 base |
| **Main customer** | Small caterers, cloud kitchens, hostels, PGs, corporate canteens | Caterers, family functions, hostels, colleges | Family functions, small caterers, institutions |
| **Competition** | Online B2B suppliers, organised distributors, big caterers with own buyers | Wholesale mandis, a few distributors, broker networks | Local kirana wholesalers, personal relationships |
| **Orders per month you can reach in year one** | 40 to 80, mostly smaller and recurring | 25 to 50, with more large events | 5 to 15 |
| **Typical order value** | Rs 20,000 to 60,000 | Rs 40,000 to 1,50,000 | Rs 15,000 to 60,000 |
| **Mandi access** | Large mandis, long distances, traffic and entry restrictions | One main mandi, 15 to 40 minutes away | Small or no mandi, stock comes from the tier-2 city |
| **Delivery cost per order** | Rs 3,000 to 5,000 | Rs 1,500 to 3,000 | Rs 2,000 to 4,000, poor vehicle use |
| **Service fee to start with** | 5 to 6% | 6 to 7% | 5 to 6% |
| **Delivery fee** | Rs 2,000 to 3,000, free above Rs 75,000 | Rs 1,500, free above Rs 50,000 | Rs 1,500 to 2,000, no free threshold |
| **Minimum order** | Rs 15,000 | Rs 10,000 | Rs 15,000 |
| **What wins** | Reliability, on-time slots, GST invoices, recurring supply | Price transparency, estimator for families, weight proof | Trust, the cook's recommendation, phone support |
| **Main risk** | Delivery cost and price competition | Seasonality | Too few orders to cover fixed costs |

Notes:

- **Tier 1:** win on recurring institutional supply first. Large weddings there use established caterers with their own buyers.
- **Tier 2:** the recommended launch choice. One mandi, short drives, many family functions held at home or in small halls.
- **Tier 3:** do not set up a separate office. Serve it from a tier-2 base within about 60 km and only for orders above the minimum.
- The app already supports several cities with separate prices. Add the city in admin, then enter its rates each morning.

---

## 9. Roadmap

- **Weeks 1 to 4:** interview 20 caterers, 5 cooks and 10 families. Collect 10 real event bills and re-quote them at your rates. This also tests the "cheated" assumption with data.
- **Months 1 to 3:** run on WhatsApp and a spreadsheet with 5 anchor caterers. Measure real wastage, delivery cost and credit behaviour.
- **Months 3 to 6:** launch the app with prices, estimator, cart, orders and weight proof.
- **Months 6 to 12:** pre-packed event kits and weekly subscriptions. A second city only after the first is profitable.

---

## 10. Main risks

Thin margin, spoilage, customer credit, seasonality, dependence on one buyer and price volatility. Credit and internal theft are the two that usually close this kind of business.

---

## Related files

- `financial-model.xlsx`: assumptions, unit economics, break-even, 24-month P&L, city tier comparison, sensitivity.
- `pitch-deck.pptx`: investor or partner presentation.
- `app/`: the working app. See `app/package.json` scripts.

## Sources

- [GST Council 56th meeting press release](https://gstcouncil.gov.in/sites/default/files/2025-09/press_release_press_information_bureau_0.pdf)
- [CBIC GST goods and services rates](https://cbic-gst.gov.in/hindi/gst-goods-services-rates.html)
- [PIB fact sheet on GST reforms](https://www.pib.gov.in/FactsheetDetails.aspx?Id=150302)
- [FSSAI kind-of-business eligibility, updated 1 April 2026](https://foscos.fssai.gov.in/assets/docs/Revised_31thMarch2026KindofBusinessEligibility.pdf)
- [New Indian Express on revised FSSAI turnover thresholds](https://www.newindianexpress.com/states/tamil-nadu/2026/Mar/16/fssai-revises-turnover-threshold-for-food-business-operators)
- [Legal Metrology (Packaged Commodities) Rules, 2011](https://indiankanoon.org/doc/10069450/)
- [IMARC India catering services market](https://www.imarcgroup.com/india-catering-services-market)
- [CaterCaptain on catering profit margins in India](https://catercaptain.com/blog/catering-business-profit-margins-india)
