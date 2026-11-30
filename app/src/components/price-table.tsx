"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useCart } from "@/components/cart-store";
import { inr } from "@/lib/pricing";
import { prettyDate } from "@/lib/dates";
import type { BoardItem } from "@/lib/data";
import { input } from "@/lib/ui";

type Row = Omit<BoardItem, "history"> & { history: { date: string; mandiRate: number; rate: number }[] };

function Sparkline({ values }: { values: number[] }) {
  const w = 84;
  const h = 26;
  if (values.length < 2) return <span className="text-xs text-neutral-400">New today</span>;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values
    .map((v, i) => `${((i / (values.length - 1)) * (w - 4) + 2).toFixed(1)},${(h - 3 - ((v - min) / span) * (h - 6)).toFixed(1)}`)
    .join(" ");
  const last = pts.split(" ").pop() ?? "";
  const up = values[values.length - 1] >= values[0];
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-label="7-day price trend" className="block">
      <polyline points={pts} fill="none" stroke={up ? "#b45309" : "#047857"} strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx={last.split(",")[0]} cy={last.split(",")[1]} r="2.5" fill={up ? "#b45309" : "#047857"} />
    </svg>
  );
}

function AddControl({ item }: { item: Row }) {
  const { add, setQty, remove, lines } = useCart();
  const inCart = lines.find((l) => l.itemId === item.id)?.qty ?? 0;
  const [draft, setDraft] = useState(item.defaultQty);
  const unit = item.unit === "litre" ? "L" : item.unit;

  const bump = (next: number) => {
    const q = Math.round(next * 100) / 100;
    if (q <= 0) remove(item.id);
    else setQty(item.id, q);
  };

  if (inCart > 0) {
    return (
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => bump(inCart - item.stepQty)}
          aria-label={`Remove ${item.stepQty} ${unit} of ${item.name}`}
          className="grid h-9 w-9 place-items-center rounded-lg border border-neutral-300 bg-white text-lg font-bold hover:border-neutral-500"
        >
          −
        </button>
        <span className="num w-16 text-center text-sm font-semibold" title="Quantity in cart">
          {inCart} {unit}
        </span>
        <button
          type="button"
          onClick={() => bump(inCart + item.stepQty)}
          aria-label={`Add ${item.stepQty} ${unit} of ${item.name}`}
          className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-700 text-lg font-bold text-white hover:bg-emerald-800"
        >
          +
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <input
        type="number"
        min={item.stepQty}
        step={item.stepQty}
        value={draft}
        aria-label={`Quantity of ${item.name} in ${unit}`}
        onChange={(e) => setDraft(Math.max(0, Number(e.target.value) || 0))}
        className="num h-9 w-20 rounded-lg border border-neutral-300 px-2 text-center text-sm outline-none focus:border-emerald-600"
      />
      <button
        type="button"
        disabled={!(draft > 0)}
        onClick={() => add(item.id, draft)}
        className="h-9 whitespace-nowrap rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-40"
      >
        Add
      </button>
    </div>
  );
}

export default function PriceTable({
  items,
  categories,
  serviceFeePercent,
}: {
  items: Row[];
  categories: { id: number; name: string }[];
  serviceFeePercent: number;
}) {
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState(0);
  const [compare, setCompare] = useState(false);
  const [bulk, setBulk] = useState(false);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((b) => {
      if (categoryId && b.categoryId !== categoryId) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        (b.nameLocal ?? "").includes(q) ||
        b.category.toLowerCase().includes(q)
      );
    });
  }, [items, search, categoryId]);

  const shown = (b: Row) =>
    bulk && b.unit === "kg"
      ? { rate: b.rate * 100, mandi: b.mandiRate * 100, label: "/ quintal" }
      : bulk && b.unit === "dozen"
        ? { rate: b.rate / 12, mandi: b.mandiRate / 12, label: "/ piece" }
        : { rate: b.rate, mandi: b.mandiRate, label: `/ ${b.unit === "litre" ? "L" : b.unit}` };

  const priceDate = items[0]?.priceDate;
  const withRetail = rows.filter((b) => b.retailReference).length;

  return (
    <div>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <input
            type="search"
            placeholder="Search rice, onion, ghee..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`${input} max-w-xs`}
            aria-label="Search items"
          />
          <div className="flex gap-1 overflow-x-auto">
            <button
              type="button"
              onClick={() => setCategoryId(0)}
              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ${categoryId === 0 ? "bg-neutral-900 text-white" : "bg-white text-neutral-700 ring-1 ring-neutral-300 hover:ring-neutral-500"}`}
            >
              All
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategoryId(c.id)}
                className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ${categoryId === c.id ? "bg-neutral-900 text-white" : "bg-white text-neutral-700 ring-1 ring-neutral-300 hover:ring-neutral-500"}`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setCompare((v) => !v)}
            aria-pressed={compare}
            className={`rounded-lg px-3 py-2 ring-1 ${compare ? "bg-emerald-50 text-emerald-800 ring-emerald-300" : "bg-white text-neutral-700 ring-neutral-300"}`}
          >
            Compare with retail
          </button>
          <button
            type="button"
            onClick={() => setBulk((v) => !v)}
            aria-pressed={bulk}
            className={`rounded-lg px-3 py-2 ring-1 ${bulk ? "bg-neutral-900 text-white ring-neutral-900" : "bg-white text-neutral-700 ring-neutral-300"}`}
          >
            {bulk ? "Per unit" : "Per quintal / piece"}
          </button>
        </div>
      </div>

      <p className="mt-3 text-sm text-neutral-600">
        {rows.length} items
        {priceDate && `, rates as of ${prettyDate(priceDate)}`}. Delivered rate = market rate plus the category markup,
        plus a {serviceFeePercent}% service fee on the bill.
      </p>
      {compare && (
        <p className="mt-1 text-sm text-neutral-600">
          Retail reference is shown only where we have a recorded quote: {withRetail} of the items below.
        </p>
      )}

      <div className="mt-4 overflow-x-auto rounded-2xl border border-neutral-200 bg-white">
        <table className="w-full min-w-[760px] border-collapse">
          <thead className="bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
            <tr>
              <th className="px-3 py-3 text-left font-semibold">Item</th>
              <th className="px-3 py-3 text-right font-semibold">Market rate</th>
              <th className="px-3 py-3 text-right font-semibold">Your rate</th>
              <th className="px-3 py-3 text-left font-semibold">7-day trend</th>
              {compare && <th className="px-3 py-3 text-right font-semibold">Retail reference</th>}
              <th className="px-3 py-3 text-right font-semibold">Add to cart</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((b) => {
              const s = shown(b);
              const prev = b.history[b.history.length - 2];
              const change = prev && prev.rate ? ((b.rate - prev.rate) / prev.rate) * 100 : 0;
              const saved =
                b.retailReference && b.rate ? ((b.retailReference - b.rate) / b.retailReference) * 100 : null;
              return (
                <tr key={b.id} className="border-t border-neutral-100 hover:bg-neutral-50/60">
                  <td className="px-3 py-2.5">
                    <span className="font-medium text-neutral-900">{b.name}</span>
                    {b.nameLocal && <span className="block text-xs text-neutral-500">{b.nameLocal}</span>}
                    <span className="mt-0.5 inline-block rounded bg-neutral-100 px-1.5 py-0.5 text-[11px] font-medium text-neutral-600">
                      {b.category}
                    </span>
                    {b.isPerishable && (
                      <span className="ml-1 inline-block rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
                        confirmed on delivery day
                      </span>
                    )}
                  </td>
                  <td className="num px-3 py-2.5 text-right text-neutral-600">
                    {inr(s.mandi)}
                    <span className="text-xs text-neutral-400">{s.label}</span>
                  </td>
                  <td className="num px-3 py-2.5 text-right font-semibold text-emerald-800">
                    {inr(s.rate)}
                    <span className="text-xs font-normal text-neutral-400">{s.label}</span>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <Sparkline values={b.history.map((h) => h.rate)} />
                      <span
                        className={`num text-xs font-semibold ${change > 0.01 ? "text-amber-700" : change < -0.01 ? "text-emerald-700" : "text-neutral-400"}`}
                        title="Change against the previous day"
                      >
                        {change > 0.01 ? "+" : ""}
                        {change.toFixed(1)}%
                      </span>
                    </div>
                  </td>
                  {compare && (
                    <td className="num px-3 py-2.5 text-right">
                      {b.retailReference ? (
                        <>
                          <span className="text-neutral-600">{inr(b.retailReference)}</span>
                          {saved !== null && saved > 0 && (
                            <span className="ml-1 rounded bg-emerald-50 px-1.5 py-0.5 text-xs font-semibold text-emerald-800">
                              {saved.toFixed(0)}% lower
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-xs text-neutral-400" title={b.retailSource ?? "No recorded retail quote"}>
                          no quote
                        </span>
                      )}
                    </td>
                  )}
                  <td className="px-3 py-2.5 text-right">
                    <AddControl item={b} />
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={compare ? 6 : 5} className="px-3 py-10 text-center text-neutral-500">
                  No items match. Try another word or clear the category.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-neutral-500">
        Market rates move every day. Items marked &quot;confirmed on delivery day&quot; are re-confirmed on the morning
        of your event. <Link href="/estimator" className="font-semibold text-emerald-700 hover:underline">Prefer to plan by menu? Use the estimator.</Link>
      </p>
    </div>
  );
}
