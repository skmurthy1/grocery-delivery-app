import Link from "next/link";
import { getActiveCityId, getPriceBoard, getSettings, type BoardItem } from "@/lib/data";
import { billTotals, fmtQty, inr } from "@/lib/pricing";
import { prettyDate } from "@/lib/dates";
import { btnGhost, btnPrimary } from "@/lib/ui";

export const metadata = { title: "Wholesale rations, delivered to your venue" };

const FEATURED = [
  "Onion",
  "Potato",
  "Tomato",
  "Toor Dal",
  "Premium Basmati Rice",
  "Refined Oil (Soybean)",
  "Pure Ghee (Loose)",
  "Sugar (Loose)",
  "Fresh Paneer (Bulk)",
  "Broiler Chicken (Dressed)",
];

export default async function HomePage() {
  const cityId = await getActiveCityId();
  const [board, settings] = await Promise.all([getPriceBoard(cityId), getSettings()]);
  const find = (name: string) => board.find((b) => b.name === name);

  const featured = FEATURED.map(find).filter((b): b is BoardItem => !!b);
  const priceDate = board[0]?.priceDate;

  const sampleSpec: [string, number][] = [
    ["Toor Dal", 40],
    ["Onion", 80],
    ["Refined Oil (Soybean)", 45],
    ["Pure Ghee (Loose)", 8],
  ];
  const sample = sampleSpec
    .map(([n, qty]) => ({ item: find(n), qty }))
    .filter((s): s is { item: BoardItem; qty: number } => !!s.item);
  const sampleBill = billTotals(sample.map((s) => ({ qty: s.qty, deliveredRate: s.item.rate, gstRate: s.item.gstRate })), {
    serviceFeePercent: Number(settings.serviceFeePercent),
    deliveryFlatFee: Number(settings.deliveryFlatFee),
    deliveryFreeAbove: Number(settings.deliveryFreeAbove),
    feeGstPercent: Number(settings.feeGstPercent),
  });

  return (
    <div>
      {/* Hero */}
      <section className="border-b border-neutral-200 bg-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 lg:grid-cols-[1.15fr_1fr] lg:py-20">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-emerald-700">
              For caterers and family functions
            </p>
            <h1 className="mt-3 text-4xl font-black leading-tight tracking-tight text-neutral-900 sm:text-5xl">
              You see the mandi rate. You pay the mandi rate, plus our stated fee.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-neutral-600">
              Bulk groceries and event rations bought at the wholesale market the same morning and delivered to your
              venue before the kitchen opens. Every line on the bill shows the market rate, our fee and the delivery
              charge separately. Nothing is hidden in the price.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/prices" className={btnPrimary}>
                Browse today&apos;s prices
              </Link>
              <Link href="/estimator" className={btnGhost}>
                Estimate my event
              </Link>
            </div>
            <p className="mt-6 text-sm text-neutral-500">
              Weddings, receptions, engagements, housewarmings, birthdays, hostel and canteen kitchens.
            </p>
          </div>

          {/* Sample bill */}
          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-neutral-900">What your bill looks like</p>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                Sample, {prettyDate(priceDate ?? "2026-01-01")}
              </span>
            </div>
            <table className="mt-4 w-full text-sm">
              <thead>
                <tr className="text-xs uppercase tracking-wide text-neutral-500">
                  <th className="pb-2 text-left font-semibold">Item</th>
                  <th className="pb-2 text-right font-semibold">Mandi rate</th>
                  <th className="pb-2 text-right font-semibold">Your rate</th>
                  <th className="pb-2 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody className="num">
                {sample.map(({ item, qty }) => (
                  <tr key={item.id} className="border-t border-neutral-200">
                    <td className="py-2.5">
                      <span className="font-medium text-neutral-900">{item.name}</span>
                      <span className="block text-xs text-neutral-500">
                        {fmtQty(qty, item.unit)} at {item.markupPercent}% over market
                      </span>
                    </td>
                    <td className="py-2.5 text-right text-neutral-600">{inr(item.mandiRate)}</td>
                    <td className="py-2.5 text-right font-semibold text-neutral-900">{inr(item.rate)}</td>
                    <td className="py-2.5 text-right text-neutral-900">{inr(qty * item.rate)}</td>
                  </tr>
                ))}
                <tr className="border-t border-neutral-300">
                  <td className="pt-2.5 font-medium" colSpan={3}>
                    Items (before GST)
                  </td>
                  <td className="pt-2.5 text-right font-medium">{inr(sampleBill.subtotal)}</td>
                </tr>
                <tr>
                  <td className="py-1 text-neutral-600" colSpan={3}>
                    Service fee ({settings.serviceFeePercent}%)
                  </td>
                  <td className="py-1 text-right">{inr(sampleBill.serviceFee)}</td>
                </tr>
                <tr>
                  <td className="py-1 text-neutral-600" colSpan={3}>
                    Delivery
                  </td>
                  <td className="py-1 text-right">
                    {sampleBill.deliveryFee === 0 ? "Free above the threshold" : inr(sampleBill.deliveryFee)}
                  </td>
                </tr>
                <tr>
                  <td className="py-1 text-neutral-600" colSpan={3}>
                    GST
                  </td>
                  <td className="py-1 text-right">{inr(sampleBill.gst + sampleBill.feeGst)}</td>
                </tr>
              </tbody>
            </table>
            <p className="mt-4 rounded-lg bg-white p-3 text-xs text-neutral-600 ring-1 ring-neutral-200">
              Dry goods are locked at the rate you ordered. Fresh items are confirmed on the delivery morning, within a
              cap of {settings.variationCapPercent}%.
            </p>
          </div>
        </div>
      </section>

      {/* Today's rates */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Today&apos;s wholesale rates</h2>
            <p className="mt-1 text-neutral-600">
              The market rate and your delivered rate, side by side.
              {priceDate && ` Updated ${prettyDate(priceDate)}.`}
            </p>
          </div>
          <Link href="/prices" className={btnGhost}>
            See all {board.length} items
          </Link>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {featured.map((b) => {
            const prev = b.history[b.history.length - 2];
            const change = prev ? ((b.rate - prev.rate) / prev.rate) * 100 : 0;
            return (
              <Link
                key={b.id}
                href="/prices"
                className="rounded-2xl border border-neutral-200 bg-white p-4 transition hover:border-emerald-600"
              >
                <p className="text-sm font-semibold text-neutral-900">{b.name}</p>
                <p className="num mt-2 text-xl font-bold text-emerald-800">
                  {inr(b.rate)}
                  <span className="text-xs font-medium text-neutral-500"> / {b.unit === "litre" ? "L" : b.unit}</span>
                </p>
                <p className="num mt-1 text-xs text-neutral-500">Market {inr(b.mandiRate)}</p>
                <p
                  className={`num mt-1 text-xs font-semibold ${change > 0.01 ? "text-amber-700" : change < -0.01 ? "text-emerald-700" : "text-neutral-400"}`}
                >
                  {change > 0.01 ? "+" : ""}
                  {change.toFixed(1)}% vs yesterday
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="border-y border-neutral-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14">
          <h2 className="text-2xl font-bold tracking-tight">How it works</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {[
              [
                "1",
                "Build your list",
                "Pick items from the daily price list, or choose a menu and guest count in the estimator and get the full ration list.",
              ],
              [
                "2",
                "We buy at the market",
                "We buy from the wholesale market the same morning as your event, and photograph or record every weighing.",
              ],
              [
                "3",
                "Delivered before the kitchen opens",
                "Early-morning delivery to the venue. The bill shows the market rate, our fee and delivery separately, with the weighing photos attached.",
              ],
            ].map(([n, title, body]) => (
              <div key={n} className="rounded-2xl border border-neutral-200 p-5">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-emerald-700 text-sm font-bold text-white">
                  {n}
                </span>
                <p className="mt-4 text-lg font-semibold">{title}</p>
                <p className="mt-1 text-sm leading-relaxed text-neutral-600">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Trust */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-2xl font-bold tracking-tight">Built so nobody has to take the price on trust</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            [
              "Open pricing",
              "The market rate is printed on every line. Our service fee is one percentage, the same for every customer.",
            ],
            [
              "Weight proof",
              "Photos of the scale reading for each lot are attached to your order. Short weight is caught before delivery.",
            ],
            [
              "Rate protection",
              "Dry goods are locked when you order. Fresh items are confirmed on the delivery morning within a capped range.",
            ],
          ].map(([title, body]) => (
            <div key={title} className="rounded-2xl bg-emerald-50 p-5 ring-1 ring-emerald-100">
              <p className="text-lg font-semibold text-emerald-900">{title}</p>
              <p className="mt-1 text-sm leading-relaxed text-emerald-950/80">{body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
