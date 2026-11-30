import Link from "next/link";
import { getActiveCityId, getCities, getPriceBoard, getSettings } from "@/lib/data";
import { inr } from "@/lib/pricing";
import { btnGhost, btnPrimary } from "@/lib/ui";

export const metadata = { title: "About us — how we buy, bill and deliver" };

export default async function AboutPage() {
  const cityId = await getActiveCityId();
  const [board, settings, cities] = await Promise.all([getPriceBoard(cityId), getSettings(), getCities()]);
  const city = cities.find((c) => c.id === cityId) ?? cities[0];

  const serviceFee = Number(settings.serviceFeePercent);
  const deliveryFee = Number(settings.deliveryFlatFee);
  const freeAbove = Number(settings.deliveryFreeAbove);
  const feeGst = Number(settings.feeGstPercent);
  const cap = Number(settings.variationCapPercent);

  // What we actually stock in this city, straight from the catalogue.
  const byCategory = new Map<string, number>();
  for (const item of board) byCategory.set(item.category, (byCategory.get(item.category) ?? 0) + 1);
  const categories = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);

  const stats: [string, string, string][] = [
    [`${serviceFee}%`, "Service fee", "One percentage on the goods, the same for every customer. It is a separate line, never folded into the rate."],
    [inr(deliveryFee), "Venue delivery", `Flat per delivery, free above ${inr(freeAbove)} of goods.`],
    [`${feeGst}%`, "GST on our fee", "Charged on the service and delivery fee. GST on the goods themselves follows each item's own rate and is passed through."],
    [`±${cap}%`, "Rate protection", "Dry goods are locked when you order. If a fresh item moves on delivery morning, it is confirmed with you inside this band."],
  ];

  return (
    <div>
      {/* Hero */}
      <section className="border-b border-neutral-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 lg:py-16">
          <p className="text-sm font-semibold uppercase tracking-wider text-emerald-700">About {settings.businessName}</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-black leading-tight tracking-tight text-neutral-900 sm:text-5xl">
            A ration supplier that shows its working.
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-neutral-600">
            {settings.businessName} supplies bulk groceries and event rations to caterers and to families hosting
            weddings and ceremonies. We buy from the wholesale market ourselves, on the morning of the event, and
            deliver to the venue before the kitchen opens.
          </p>
          <p className="mt-4 max-w-2xl text-lg text-neutral-600">
            The bill does not mix the two sides of the trade. What the market charged, what we charge for the work,
            and what delivery cost are printed on separate lines — with a photo of the weighing scale behind the
            goods.
          </p>
        </div>
      </section>

      {/* Why */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-2xl font-bold tracking-tight">Why we built it this way</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            [
              "Wholesale markets price for traders",
              "A caterer buying for one wedding walks in as a retail customer, at retail rates, against traders who buy every day. The difference is real money on a large event.",
            ],
            [
              "Middlemen hide their margin",
              "When one number covers everything, there is no way to tell an honest rate from a padded one. You are trusting the supplier, not the price.",
            ],
            [
              "Our answer is the bill itself",
              "Market rate, our stated fee and delivery, separately, every time. Nobody has to take the price on trust because the price is shown.",
            ],
          ].map(([title, body]) => (
            <div key={title} className="rounded-2xl border border-neutral-200 p-5">
              <p className="text-lg font-semibold">{title}</p>
              <p className="mt-1 text-sm leading-relaxed text-neutral-600">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* The money, in numbers */}
      <section className="border-y border-neutral-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14">
          <h2 className="text-2xl font-bold tracking-tight">What our charges are, in numbers</h2>
          <p className="mt-2 max-w-2xl text-sm text-neutral-600">
            Read live from our own settings — the same values the checkout uses. If they change, this page changes
            with them.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {stats.map(([value, label, body]) => (
              <div key={label} className="rounded-2xl bg-emerald-50 p-5 ring-1 ring-emerald-100">
                <p className="text-3xl font-black tracking-tight text-emerald-900">{value}</p>
                <p className="mt-1 text-sm font-semibold text-emerald-900">{label}</p>
                <p className="mt-2 text-sm leading-relaxed text-emerald-950/80">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* A morning */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-2xl font-bold tracking-tight">How an event morning runs</h2>
        <ol className="mt-6 grid gap-4 md:grid-cols-4">
          {[
            ["Early hours", "We buy at the wholesale market ourselves, on the morning of the event, not from a middleman the day before."],
            ["At the scale", "Each lot is weighed and the scale reading photographed. That photo travels with your order."],
            ["Loading", "Dry goods are counted and sealed; fresh items are checked against the confirmed quantity."],
            ["Before the kitchen", "Delivery to the venue in the early-morning window, with the bill and the weighing photos."],
          ].map(([title, body], i) => (
            <li key={title} className="rounded-2xl border border-neutral-200 p-5">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-emerald-700 text-sm font-bold text-white">
                {i + 1}
              </span>
              <p className="mt-4 text-base font-semibold">{title}</p>
              <p className="mt-1 text-sm leading-relaxed text-neutral-600">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Catalogue + place */}
      <section className="border-y border-neutral-200 bg-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 lg:grid-cols-[1.3fr_1fr]">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">What we supply</h2>
            <p className="mt-2 text-sm text-neutral-600">
              {board.length} items across {categories.length} groups, priced with the market every day.
            </p>
            <ul className="mt-5 flex flex-wrap gap-2">
              {categories.map(([name, count]) => (
                <li key={name} className="rounded-full border border-neutral-300 px-3 py-1.5 text-sm text-neutral-700">
                  {name} <span className="text-neutral-400">· {count}</span>
                </li>
              ))}
            </ul>
            <Link href="/prices" className={`${btnPrimary} mt-6`}>
              Browse today&apos;s prices
            </Link>
          </div>
          <div className="rounded-2xl border border-neutral-200 p-6">
            <h3 className="text-lg font-semibold">Where we operate</h3>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              Today we buy at the wholesale market in{" "}
              <span className="font-semibold text-neutral-900">
                {city?.name}
                {city?.state ? `, ${city.state}` : ""}
              </span>{" "}
              and deliver to venues in the same city. Prices are published per city, so the board you see is the
              board you are billed on.
            </p>
            <p className="mt-4 text-sm leading-relaxed text-neutral-600">
              Planning an event here? Start from the price list or run your guest count through the estimator and
              you will have a full ration list and a bill estimate in a minute.
            </p>
            <Link href="/estimator" className={`${btnGhost} mt-6`}>
              Estimate my event
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
