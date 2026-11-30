"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveCategoryMarkups, saveItem, type ItemInput } from "@/app/actions/admin";
import { btnGhost, btnPrimary, btnSm, card, input, label, td, th } from "@/lib/ui";

type Category = { id: number; name: string; markupPercent: number; count: number };
type ItemRow = {
  id: number;
  categoryId: number;
  category: string;
  name: string;
  nameLocal: string | null;
  unit: string;
  defaultQty: number;
  stepQty: number;
  hsnCode: string;
  gstRate: number;
  isPerishable: boolean;
  isActive: boolean;
  priceDate: string | null;
};

const EMPTY: ItemInput = {
  categoryId: 0,
  name: "",
  nameLocal: "",
  unit: "kg",
  defaultQty: 10,
  stepQty: 5,
  hsnCode: "",
  gstRate: 0,
  isPerishable: false,
  isActive: true,
};

export default function ItemsManager({ categories, items }: { categories: Category[]; items: ItemRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [markups, setMarkups] = useState<Map<number, string>>(() => new Map(categories.map((c) => [c.id, String(c.markupPercent)])));
  const [filter, setFilter] = useState(0);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<ItemInput | null>(null);

  const saveMarkups = () => {
    startTransition(async () => {
      const r = await saveCategoryMarkups(categories.map((c) => ({ id: c.id, markupPercent: Number(markups.get(c.id)) })));
      setMessage(r.ok ? "Markups saved. New prices use the new markup; earlier rates are unchanged." : (r.error ?? "Could not save."));
      if (r.ok) router.refresh();
    });
  };

  const submit = (item: ItemInput) => {
    startTransition(async () => {
      const r = await saveItem(item);
      setMessage(r.ok ? `Saved ${item.name.trim()}.` : (r.error ?? "Could not save."));
      if (r.ok) {
        setEditing(null);
        router.refresh();
      }
    });
  };

  const visible = items.filter(
    (i) => (!filter || i.categoryId === filter) && (!search.trim() || i.name.toLowerCase().includes(search.trim().toLowerCase())),
  );

  return (
    <div className="space-y-6">
      {message && (
        <p className="rounded-lg bg-neutral-900 p-3 text-sm font-medium text-white" role="status">
          {message}
        </p>
      )}

      <section className={`${card} p-5`}>
        <h2 className="font-semibold">Category markup</h2>
        <p className="mt-1 text-sm text-neutral-600">
          Added to the market rate to get the delivered rate. Applies to prices published from now on.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => (
            <div key={c.id} className="flex items-end gap-2">
              <div className="flex-1">
                <label className={label} htmlFor={`markup-${c.id}`}>{c.name}</label>
                <input
                  id={`markup-${c.id}`}
                  type="number"
                  min={0}
                  max={500}
                  step="0.5"
                  className={input}
                  value={markups.get(c.id) ?? ""}
                  onChange={(e) => setMarkups((prev) => new Map(prev).set(c.id, e.target.value))}
                />
              </div>
              <span className="pb-2.5 text-sm text-neutral-500">% over market</span>
            </div>
          ))}
        </div>
        <button type="button" disabled={pending} onClick={saveMarkups} className={`${btnPrimary} mt-4`}>
          Save markups
        </button>
      </section>

      <section className={`${card} p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Items</h2>
          <button type="button" onClick={() => setEditing({ ...EMPTY, categoryId: categories[0]?.id ?? 0 })} className={btnPrimary}>
            Add item
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <input type="search" placeholder="Search items" value={search} onChange={(e) => setSearch(e.target.value)} className={`${input} max-w-xs`} aria-label="Search items" />
          <select value={filter} onChange={(e) => setFilter(Number(e.target.value))} className={`${input} w-auto`} aria-label="Category filter">
            <option value={0}>All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse">
            <thead className="bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
              <tr>
                <th className={th}>Item</th>
                <th className={th}>Category</th>
                <th className={th}>Unit</th>
                <th className={`${th} text-right`}>Default</th>
                <th className={`${th} text-right`}>Step</th>
                <th className={th}>HSN</th>
                <th className={`${th} text-right`}>GST</th>
                <th className={th}>Flags</th>
                <th className={th}>Last priced</th>
                <th className={th} />
              </tr>
            </thead>
            <tbody className="num">
              {visible.map((i) => (
                <tr key={i.id} className="border-t border-neutral-100">
                  <td className={td}>
                    <span className="font-medium">{i.name}</span>
                    {i.nameLocal && <span className="block text-xs text-neutral-500">{i.nameLocal}</span>}
                  </td>
                  <td className={td}>{i.category}</td>
                  <td className={td}>{i.unit}</td>
                  <td className={`${td} text-right`}>{i.defaultQty}</td>
                  <td className={`${td} text-right`}>{i.stepQty}</td>
                  <td className={td}>{i.hsnCode || "—"}</td>
                  <td className={`${td} text-right`}>{i.gstRate > 0 ? `${i.gstRate}%` : "nil"}</td>
                  <td className={td}>
                    {i.isPerishable && <span className="mr-1 rounded bg-amber-50 px-1.5 py-0.5 text-xs text-amber-800">perishable</span>}
                    {!i.isActive && <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-xs text-neutral-600">inactive</span>}
                  </td>
                  <td className={`${td} text-neutral-600`}>{i.priceDate ?? "never"}</td>
                  <td className={`${td} text-right`}>
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          id: i.id,
                          categoryId: i.categoryId,
                          name: i.name,
                          nameLocal: i.nameLocal ?? "",
                          unit: i.unit,
                          defaultQty: i.defaultQty,
                          stepQty: i.stepQty,
                          hsnCode: i.hsnCode,
                          gstRate: i.gstRate,
                          isPerishable: i.isPerishable,
                          isActive: i.isActive,
                        })
                      }
                      className={`${btnGhost} ${btnSm}`}
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr>
                  <td colSpan={10} className="px-3 py-8 text-center text-sm text-neutral-500">
                    No items match.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {editing && (
        <section className={`${card} p-5`}>
          <h2 className="font-semibold">{editing.id ? "Edit item" : "Add item"}</h2>
          <ItemForm
            key={editing.id ?? "new"}
            initial={editing}
            categories={categories}
            pending={pending}
            onCancel={() => setEditing(null)}
            onSubmit={submit}
          />
        </section>
      )}
    </div>
  );
}

function ItemForm({
  initial,
  categories,
  pending,
  onCancel,
  onSubmit,
}: {
  initial: ItemInput;
  categories: Category[];
  pending: boolean;
  onCancel: () => void;
  onSubmit: (item: ItemInput) => void;
}) {
  const [v, setV] = useState<ItemInput>(initial);
  const set = <K extends keyof ItemInput>(k: K, value: ItemInput[K]) => setV((prev) => ({ ...prev, [k]: value }));
  const num = (s: string) => Number(s);

  return (
    <form
      action={() => onSubmit(v)}
      className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      <div>
        <label className={label} htmlFor="i-name">Name</label>
        <input id="i-name" required minLength={2} className={input} value={v.name} onChange={(e) => set("name", e.target.value)} />
      </div>
      <div>
        <label className={label} htmlFor="i-local">Name in local language (optional)</label>
        <input id="i-local" className={input} value={v.nameLocal} onChange={(e) => set("nameLocal", e.target.value)} />
      </div>
      <div>
        <label className={label} htmlFor="i-cat">Category</label>
        <select id="i-cat" className={input} value={v.categoryId} onChange={(e) => set("categoryId", num(e.target.value))}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.markupPercent}%)
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className={label} htmlFor="i-unit">Unit</label>
        <select id="i-unit" className={input} value={v.unit} onChange={(e) => set("unit", e.target.value)}>
          <option value="kg">kg</option>
          <option value="litre">litre</option>
          <option value="dozen">dozen</option>
          <option value="piece">piece</option>
        </select>
      </div>
      <div>
        <label className={label} htmlFor="i-def">Default quantity</label>
        <input id="i-def" type="number" min={0.01} step="0.01" required className={input} value={v.defaultQty} onChange={(e) => set("defaultQty", num(e.target.value))} />
      </div>
      <div>
        <label className={label} htmlFor="i-step">Step</label>
        <input id="i-step" type="number" min={0.01} step="0.01" required className={input} value={v.stepQty} onChange={(e) => set("stepQty", num(e.target.value))} />
      </div>
      <div>
        <label className={label} htmlFor="i-hsn">HSN code</label>
        <input id="i-hsn" className={input} value={v.hsnCode} onChange={(e) => set("hsnCode", e.target.value)} />
      </div>
      <div>
        <label className={label} htmlFor="i-gst">GST rate (%)</label>
        <input id="i-gst" type="number" min={0} max={100} step="0.5" required className={input} value={v.gstRate} onChange={(e) => set("gstRate", num(e.target.value))} />
      </div>
      <fieldset className="flex items-center gap-4 pt-6">
        <label className="flex items-center gap-2 text-sm font-medium text-neutral-800">
          <input type="checkbox" checked={v.isPerishable} onChange={(e) => set("isPerishable", e.target.checked)} /> Perishable
        </label>
        {initial.id && (
          <label className="flex items-center gap-2 text-sm font-medium text-neutral-800">
            <input type="checkbox" checked={v.isActive} onChange={(e) => set("isActive", e.target.checked)} /> Active
          </label>
        )}
      </fieldset>
      <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
        <button type="submit" disabled={pending} className={btnPrimary}>
          {pending ? "Saving…" : "Save item"}
        </button>
        <button type="button" onClick={onCancel} className={btnGhost}>
          Cancel
        </button>
      </div>
    </form>
  );
}
