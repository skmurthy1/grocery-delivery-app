"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { savePrices } from "@/app/actions/admin";
import type { AdminPriceRow } from "@/lib/queries";
import { deliveredRate, inr } from "@/lib/pricing";
import { btnGhost, btnPrimary, card, input } from "@/lib/ui";

type Draft = { mandiRate: string; retailReference: string };

export default function AdminPriceSheet({
  cityId,
  date,
  rows,
}: {
  cityId: number;
  date: string;
  rows: AdminPriceRow[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState(0);
  const [onlyChanged, setOnlyChanged] = useState(false);
  const [drafts, setDrafts] = useState<Map<number, Draft>>(
    () =>
      new Map(
        rows.map((r) => [
          r.id,
          {
            mandiRate: r.mandiRate === null ? "" : String(r.mandiRate),
            retailReference: r.retailReference === null ? "" : String(r.retailReference),
          },
        ]),
      ),
  );

  const categories = useMemo(() => {
    const m = new Map<number, string>();
    for (const r of rows) if (!m.has(r.categoryId)) m.set(r.categoryId, r.category);
    return [...m];
  }, [rows]);

  const isChanged = (r: AdminPriceRow) => {
    const d = drafts.get(r.id);
    if (!d) return false;
    return (
      (Number(d.mandiRate) || null) !== r.mandiRate || (Number(d.retailReference) || null) !== r.retailReference
    );
  };

  const publishable = rows.filter((r) => Number(drafts.get(r.id)?.mandiRate) > 0);
  const stale = rows.filter((r) => r.priceDate !== date && Number(drafts.get(r.id)?.mandiRate) > 0).length;

  const visible = rows.filter((r) => {
    if (categoryId && r.categoryId !== categoryId) return false;
    if (onlyChanged && !isChanged(r)) return false;
    const q = search.trim().toLowerCase();
    return !q || r.name.toLowerCase().includes(q) || r.category.toLowerCase().includes(q);
  });

  const set = (id: number, patch: Partial<Draft>) =>
    setDrafts((prev) => new Map(prev).set(id, { ...(prev.get(id) ?? { mandiRate: "", retailReference: "" }), ...patch }));

  const publish = (list: AdminPriceRow[]) => {
    setMessage(null);
    startTransition(async () => {
      const result = await savePrices({
        cityId,
        date,
        rows: list.map((r) => ({
          itemId: r.id,
          mandiRate: Number(drafts.get(r.id)?.mandiRate),
          retailReference: Number(drafts.get(r.id)?.retailReference) || null,
        })),
      });
      setMessage(result.ok ? `Published ${result.saved} rates for ${date}.` : (result.error ?? "Could not save."));
      if (result.ok) router.refresh();
    });
  };

  return (
    <div>
      <div className={`${card} p-4`}>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm">
            <span className="font-semibold">Publishing for {date}.</span>{" "}
            {stale > 0
              ? `${stale} items still show an older rate. Check them and publish to carry them forward.`
              : "All items have a rate for today."}
          </p>
          <div className="ml-auto flex flex-wrap gap-2">
            <button type="button" disabled={pending} onClick={() => publish(rows.filter((r) => isChanged(r) && Number(drafts.get(r.id)?.mandiRate) > 0))} className={btnGhost}>
              Save changed only
            </button>
            <button type="button" disabled={pending || publishable.length === 0} onClick={() => publish(publishable)} className={btnPrimary}>
              Publish all ({publishable.length})
            </button>
          </div>
        </div>
        {message && (
          <p className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm font-medium text-emerald-900 ring-1 ring-emerald-200">
            {message}
          </p>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <input
          type="search"
          placeholder="Search items"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={`${input} max-w-xs`}
          aria-label="Search items"
        />
        <select value={categoryId} onChange={(e) => setCategoryId(Number(e.target.value))} className={`${input} w-auto`} aria-label="Category">
          <option value={0}>All categories</option>
          {categories.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm font-medium text-neutral-700">
          <input type="checkbox" checked={onlyChanged} onChange={(e) => setOnlyChanged(e.target.checked)} />
          Only changed
        </label>
      </div>

      <div className={`${card} mt-3 overflow-x-auto`}>
        <table className="w-full min-w-[760px] border-collapse">
          <thead className="bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
            <tr>
              <th className="px-3 py-3 text-left font-semibold">Item</th>
              <th className="px-3 py-3 text-right font-semibold">Market rate today</th>
              <th className="px-3 py-3 text-right font-semibold">Delivered rate</th>
              <th className="px-3 py-3 text-right font-semibold">Retail reference</th>
              <th className="px-3 py-3 text-right font-semibold">Previous</th>
              <th className="px-3 py-3 text-left font-semibold">State</th>
            </tr>
          </thead>
          <tbody className="num">
            {visible.map((r) => {
              const d = drafts.get(r.id) ?? { mandiRate: "", retailReference: "" };
              const rate = Number(d.mandiRate);
              return (
                <tr key={r.id} className="border-t border-neutral-100">
                  <td className="px-3 py-2">
                    <span className="text-sm font-medium text-neutral-900">{r.name}</span>
                    <span className="block text-xs text-neutral-500">
                      {r.category} per {r.unit}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      value={d.mandiRate}
                      aria-label={`Market rate for ${r.name}`}
                      onChange={(e) => set(r.id, { mandiRate: e.target.value })}
                      className="num w-28 rounded-lg border border-neutral-300 px-2 py-1.5 text-right text-sm outline-none focus:border-emerald-600"
                    />
                  </td>
                  <td className={`px-3 py-2 text-right font-medium ${isChanged(r) ? "text-emerald-700" : "text-neutral-600"}`}>
                    {rate > 0 ? inr(deliveredRate(rate, r.markupPercent)) : "—"}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      value={d.retailReference}
                      aria-label={`Retail reference for ${r.name}`}
                      onChange={(e) => set(r.id, { retailReference: e.target.value })}
                      className="num w-28 rounded-lg border border-neutral-300 px-2 py-1.5 text-right text-sm outline-none focus:border-emerald-600"
                    />
                  </td>
                  <td className="px-3 py-2 text-right text-neutral-600">
                    {r.mandiRate === null ? "no rate yet" : inr(r.mandiRate)}
                  </td>
                  <td className="px-3 py-2">
                    {r.priceDate !== date ? (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                        {r.priceDate ?? "unpriced"}
                      </span>
                    ) : isChanged(r) ? (
                      <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-800 ring-1 ring-sky-200">edited</span>
                    ) : (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200">current</span>
                    )}
                  </td>
                </tr>
              );
            })}
            {visible.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-8 text-center text-sm text-neutral-500">
                  No items match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-neutral-600">
        The delivered rate is always market rate plus the category markup. Leave the retail reference blank unless you
        have a recorded quote for it.
      </p>
    </div>
  );
}
