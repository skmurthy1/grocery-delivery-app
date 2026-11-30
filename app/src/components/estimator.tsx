"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useCart } from "@/components/cart-store";
import { billTotals, fmtQty, inr, r2, type FeeSettings } from "@/lib/pricing";
import type { MenuWithRates } from "@/lib/queries";
import { btnPrimary, card, input, label } from "@/lib/ui";

/** Quantities are tidy so the kitchen can actually order them: half units for weights, whole units for counts. */
function tidyQty(qty: number, unit: string): number {
  return unit === "kg" || unit === "litre" ? r2(Math.round(qty * 2) / 2) : Math.max(1, Math.round(qty));
}

export default function Estimator({
  menus,
  fees,
  variationCapPercent,
}: {
  menus: MenuWithRates[];
  fees: FeeSettings;
  variationCapPercent: number;
}) {
  const [menuId, setMenuId] = useState(menus[0]?.id ?? 0);
  const [guests, setGuests] = useState(500);
  const [added, setAdded] = useState(false);
  const { setQty, lines: cartLines, ready } = useCart();

  const menu = menus.find((m) => m.id === menuId) ?? menus[0];

  const lines = useMemo(
    () =>
      (menu?.ingredients ?? []).map((i) => ({
        ...i,
        qty: tidyQty((i.qtyPer100Guests * guests) / 100, i.unit),
      })),
    [menu, guests],
  );

  const totals = useMemo(
    () =>
      billTotals(
        lines.map((l) => ({ qty: l.qty, deliveredRate: l.rate, gstRate: l.gstRate })),
        fees,
      ),
    [lines, fees],
  );

  if (!menu) {
    return (
      <div className={`${card} p-8 text-center text-neutral-600`}>
        No menus are published yet. <Link href="/prices" className="font-semibold text-emerald-700">Build a cart from the price list</Link> instead.
      </div>
    );
  }

  const addToCart = () => {
    for (const l of lines) {
      const existing = cartLines.find((c) => c.itemId === l.itemId)?.qty ?? 0;
      setQty(l.itemId, r2(existing + l.qty));
    }
    setAdded(true);
  };

  const perishableCount = lines.filter((l) => l.isPerishable).length;

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <aside className={`${card} h-fit p-5`}>
        <label className={label} htmlFor="menu">Menu</label>
        <select
          id="menu"
          className={input}
          value={menu.id}
          onChange={(e) => {
            setMenuId(Number(e.target.value));
            setAdded(false);
          }}
        >
          {menus.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
        <p className="mt-2 text-sm text-neutral-600">{menu.description}</p>

        <div className="mt-5">
          <label className={label} htmlFor="guests">Number of guests</label>
          <input
            id="guests"
            type="number"
            min={25}
            max={20000}
            step={25}
            className={input}
            value={guests}
            onChange={(e) => {
              setGuests(Math.max(0, Number(e.target.value) || 0));
              setAdded(false);
            }}
          />
          <div className="mt-2 flex gap-2">
            {[100, 250, 500, 1000].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => {
                  setGuests(n);
                  setAdded(false);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold ring-1 ${guests === n ? "bg-neutral-900 text-white ring-neutral-900" : "bg-white text-neutral-700 ring-neutral-300"}`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 border-t border-neutral-200 pt-4">
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-neutral-600">Items (before GST)</dt>
              <dd className="num font-medium">{inr(totals.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-neutral-600">Service fee ({fees.serviceFeePercent}%)</dt>
              <dd className="num font-medium">{inr(totals.serviceFee)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-neutral-600">Delivery</dt>
              <dd className="num font-medium">{totals.deliveryFee === 0 ? "Free" : inr(totals.deliveryFee)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-neutral-600">GST</dt>
              <dd className="num font-medium">{inr(totals.gst + totals.feeGst)}</dd>
            </div>
          </dl>
          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 border-t border-neutral-200 pt-3">
            <span className="font-semibold">Estimated total</span>
            <span className="num text-2xl font-black text-emerald-800">{inr(totals.total)}</span>
          </div>
          <p className="num mt-1 text-right text-sm text-neutral-600">
            about {inr(r2(totals.total / Math.max(guests, 1)))} per guest for rations
          </p>
        </div>

        <button type="button" onClick={addToCart} disabled={!ready || guests <= 0} className={`${btnPrimary} mt-5 w-full`}>
          Add full ration list to cart
        </button>
        {added && (
          <p className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
            Added. You can change quantities in the cart before checking out.{" "}
            <Link href="/cart" className="font-semibold underline">
              Go to cart
            </Link>
          </p>
        )}
        <p className="mt-3 text-xs leading-relaxed text-neutral-500">
          This is an estimate. Quantities are typical starting figures per 100 guests, not a quote. {perishableCount}{" "}
          fresh items are re-confirmed on the delivery morning, within {variationCapPercent}%.
        </p>
      </aside>

      <section className={`${card} overflow-x-auto`}>
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
          <h2 className="font-semibold">{menu.name}</h2>
          <span className="text-sm text-neutral-600">
            {lines.length} items for {guests.toLocaleString("en-IN")} guests
          </span>
        </div>
        <table className="mt-3 w-full min-w-[560px] border-collapse">
          <thead className="bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
            <tr>
              <th className="px-4 py-2 text-left font-semibold">Item</th>
              <th className="px-4 py-2 text-right font-semibold">Quantity</th>
              <th className="px-4 py-2 text-right font-semibold">Rate</th>
              <th className="px-4 py-2 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody className="num">
            {lines.map((l) => (
              <tr key={l.itemId} className="border-t border-neutral-100">
                <td className="px-4 py-2">
                  <span className="font-medium text-neutral-900">{l.name}</span>
                  {l.isPerishable && (
                    <span className="ml-2 rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
                      fresh
                    </span>
                  )}
                </td>
                <td className="px-4 py-2 text-right">{fmtQty(l.qty, l.unit)}</td>
                <td className="px-4 py-2 text-right text-neutral-600">{inr(l.rate)}</td>
                <td className="px-4 py-2 text-right font-medium">{inr(l.qty * l.rate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
