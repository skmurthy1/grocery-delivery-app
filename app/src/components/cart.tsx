"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { placeOrder } from "@/app/actions/site";
import { useCart } from "@/components/cart-store";
import { billTotals, fmtQty, inr, r2, type FeeSettings } from "@/lib/pricing";
import { DELIVERY_SLOTS, btnGhost, btnPrimary, card, input, label } from "@/lib/ui";
import { todayIST } from "@/lib/dates";

export type CartProduct = {
  id: number;
  name: string;
  unit: string;
  stepQty: number;
  rate: number;
  gstRate: number;
  isPerishable: boolean;
};

type Line = { qty: number; deliveredRate: number; gstRate: number };

function billFor(lines: { itemId: number; qty: number }[], byId: Map<number, CartProduct>, fees: FeeSettings) {
  const rows: Line[] = [];
  for (const l of lines) {
    const p = byId.get(l.itemId);
    if (p) rows.push({ qty: l.qty, deliveredRate: p.rate, gstRate: p.gstRate });
  }
  return billTotals(rows, fees);
}

function Summary({ fees, total, children }: { fees: FeeSettings; total: ReturnType<typeof billTotals>; children?: React.ReactNode }) {
  return (
    <aside className={`${card} p-5`}>
      <h2 className="font-semibold">Order summary</h2>
      <dl className="mt-3 space-y-1.5 text-sm">
        <div className="flex justify-between">
          <dt className="text-neutral-600">Items (before GST)</dt>
          <dd className="num font-medium">{inr(total.subtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-neutral-600">Service fee ({fees.serviceFeePercent}%)</dt>
          <dd className="num font-medium">{inr(total.serviceFee)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-neutral-600">Delivery</dt>
          <dd className="num font-medium">{total.deliveryFee === 0 ? "Free" : inr(total.deliveryFee)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-neutral-600">GST</dt>
          <dd className="num font-medium">{inr(total.gst + total.feeGst)}</dd>
        </div>
      </dl>
      {total.deliveryFee === 0 && total.subtotal > 0 && (
        <p className="mt-2 text-xs text-emerald-700">
          Delivery is free on bills above Rs {fees.deliveryFreeAbove.toLocaleString("en-IN")}.
        </p>
      )}
      <div className="mt-3 flex items-baseline justify-between border-t border-neutral-200 pt-3">
        <span className="font-semibold">Total</span>
        <span className="num text-2xl font-black text-emerald-800">{inr(total.total)}</span>
      </div>
      {children}
    </aside>
  );
}

function QuantityStepper({ product, qty }: { product: CartProduct; qty: number }) {
  const { setQty } = useCart();
  return (
    <div className="flex items-center justify-center gap-1">
      <button
        type="button"
        aria-label={`Reduce ${product.name}`}
        onClick={() => setQty(product.id, qty - product.stepQty)}
        className="grid h-8 w-8 place-items-center rounded-lg border border-neutral-300 text-base font-bold hover:border-neutral-500"
      >
        −
      </button>
      <span className="w-24 text-center text-sm font-semibold">{fmtQty(qty, product.unit)}</span>
      <button
        type="button"
        aria-label={`Add more ${product.name}`}
        onClick={() => setQty(product.id, r2(qty + product.stepQty))}
        className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-700 text-base font-bold text-white hover:bg-emerald-800"
      >
        +
      </button>
    </div>
  );
}

export function CartView({ products, fees }: { products: CartProduct[]; fees: FeeSettings }) {
  const { lines, remove, ready } = useCart();
  const byId = new Map(products.map((p) => [p.id, p]));
  const rows = lines.flatMap((l) => {
    const product = byId.get(l.itemId);
    return product ? [{ itemId: l.itemId, qty: l.qty, product }] : [];
  });

  if (!ready) return <p className="p-6 text-sm text-neutral-500">Loading your cart…</p>;

  if (rows.length === 0) {
    return (
      <div className={`${card} p-10 text-center`}>
        <p className="font-semibold">Your cart is empty</p>
        <p className="mt-1 text-sm text-neutral-600">Add items from the price list, or start from a menu.</p>
        <div className="mt-5 flex justify-center gap-3">
          <Link href="/prices" className={btnPrimary}>
            Browse prices
          </Link>
          <Link href="/estimator" className={btnGhost}>
            Estimate by menu
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className={`${card} overflow-x-auto`}>
        <table className="w-full min-w-[600px] border-collapse">
          <thead className="bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
            <tr>
              <th className="px-4 py-3 text-left font-semibold">Item</th>
              <th className="px-4 py-3 text-right font-semibold">Rate</th>
              <th className="px-4 py-3 text-center font-semibold">Quantity</th>
              <th className="px-4 py-3 text-right font-semibold">Amount</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="num">
            {rows.map(({ itemId, qty, product }) => (
              <tr key={itemId} className="border-t border-neutral-100">
                <td className="px-4 py-2.5">
                  <span className="font-medium text-neutral-900">{product.name}</span>
                  {product.isPerishable && (
                    <span className="ml-2 rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
                      confirmed on delivery day
                    </span>
                  )}
                </td>
                <td className="px-4 py-2.5 text-right text-neutral-600">
                  {inr(product.rate)} / {product.unit === "litre" ? "L" : product.unit}
                </td>
                <td className="px-4 py-2.5">
                  <QuantityStepper product={product} qty={qty} />
                </td>
                <td className="px-4 py-2.5 text-right font-medium">{inr(qty * product.rate)}</td>
                <td className="px-4 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => remove(itemId)}
                    className="text-xs font-semibold text-neutral-500 hover:text-red-600"
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-4">
        <Summary fees={fees} total={billFor(lines, byId, fees)}>
          <Link href="/checkout" className={`${btnPrimary} mt-4 w-full`}>
            Proceed to checkout
          </Link>
        </Summary>
      </div>
    </div>
  );
}

export function CheckoutForm({
  products,
  fees,
  customerName,
  advancePercent,
}: {
  products: CartProduct[];
  fees: FeeSettings;
  customerName: string;
  advancePercent: number;
}) {
  const router = useRouter();
  const { lines, clear, ready } = useCart();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const byId = new Map(products.map((p) => [p.id, p]));
  const total = billFor(lines, byId, fees);
  const advance = Math.min(total.total, r2((total.total * advancePercent) / 100));

  if (!ready) return <p className="text-sm text-neutral-500">Loading…</p>;
  if (lines.length === 0) {
    return (
      <div className={`${card} p-10 text-center`}>
        <p className="font-semibold">Your cart is empty</p>
        <Link href="/prices" className={`${btnPrimary} mt-4`}>
          Browse prices
        </Link>
      </div>
    );
  }

  const submit = (formData: FormData) => {
    setError(null);
    startTransition(async () => {
      const result = await placeOrder({
        items: lines.map((l) => ({ itemId: l.itemId, qty: l.qty })),
        eventDate: String(formData.get("eventDate") ?? ""),
        deliverySlot: String(formData.get("deliverySlot") ?? ""),
        address: String(formData.get("address") ?? ""),
        notes: String(formData.get("notes") ?? ""),
      });
      if (!result.ok || !result.orderId) {
        setError(result.error ?? "The order could not be placed.");
        return;
      }
      clear();
      router.push(`/orders/${result.orderId}`);
      router.refresh();
    });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <form action={submit} className={`${card} space-y-4 p-5`}>
        <p className="text-sm text-neutral-600">
          Ordering as <span className="font-semibold text-neutral-900">{customerName}</span>. Dry goods are locked at
          today&apos;s rate. Fresh items are confirmed on the delivery morning.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={label} htmlFor="eventDate">Event date</label>
            <input id="eventDate" name="eventDate" type="date" required min={todayIST()} className={input} />
          </div>
          <div>
            <label className={label} htmlFor="deliverySlot">Delivery slot</label>
            <select id="deliverySlot" name="deliverySlot" className={input} defaultValue={DELIVERY_SLOTS[0]}>
              {DELIVERY_SLOTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className={label} htmlFor="address">Delivery address (venue)</label>
          <textarea
            id="address"
            name="address"
            required
            minLength={8}
            rows={3}
            placeholder="Venue name, street, landmark, city"
            className={input}
          />
        </div>
        <div>
          <label className={label} htmlFor="notes">Notes for our team (optional)</label>
          <textarea
            id="notes"
            name="notes"
            rows={2}
            placeholder="Gate entry time, contact person on site, loading restrictions"
            className={input}
          />
        </div>
        {error && (
          <p className="rounded-lg bg-red-50 p-3 text-sm font-medium text-red-700 ring-1 ring-red-200">{error}</p>
        )}
        <button type="submit" disabled={pending} className={btnPrimary}>
          {pending ? "Placing order…" : "Place order"}
        </button>
      </form>

      <div className="space-y-4">
        <Summary fees={fees} total={total} />
        <div className={`${card} p-5`}>
          <p className="text-sm font-semibold">Advance due now: {inr(advance)}</p>
          <p className="num mt-1 text-sm text-neutral-600">
            {advancePercent}% of the bill. Balance {inr(total.total - advance)} on delivery.
          </p>
          <p className="mt-2 text-xs text-neutral-500">A UPI payment link is on the order page.</p>
        </div>
      </div>
    </div>
  );
}
