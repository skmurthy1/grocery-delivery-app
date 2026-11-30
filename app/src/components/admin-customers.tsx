"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveCustomer, type CustomerInput } from "@/app/actions/admin";
import { CUSTOMER_TYPES, btnGhost, btnPrimary, btnSm, card, input, label, td, th } from "@/lib/ui";

type City = { id: number; name: string };
type Row = {
  id: number;
  name: string;
  phone: string;
  type: string;
  cityId: number;
  advancePercent: number;
  creditLimit: number;
};

const fresh = (cityId: number): CustomerInput => ({
  name: "",
  phone: "",
  type: "family",
  cityId,
  advancePercent: 50,
  creditLimit: 0,
  password: "",
});

export default function CustomersManager({ customers, cities }: { customers: Row[]; cities: City[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<CustomerInput | null>(null);
  const [search, setSearch] = useState("");

  const submit = (c: CustomerInput) => {
    startTransition(async () => {
      const r = await saveCustomer(c);
      setMessage(r.ok ? `Saved ${c.name.trim()}.` : (r.error ?? "Could not save."));
      if (r.ok) {
        setAdding(false);
        setEditing(null);
        router.refresh();
      }
    });
  };

  const q = search.trim().toLowerCase();
  const visible = customers.filter((c) => !q || c.name.toLowerCase().includes(q) || c.phone.includes(q));

  return (
    <div className="space-y-6">
      {message && (
        <p className="rounded-lg bg-neutral-900 p-3 text-sm font-medium text-white" role="status">
          {message}
        </p>
      )}

      <section className={`${card} p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Customers</h2>
          <button type="button" onClick={() => setAdding(true)} className={btnPrimary}>
            Add customer
          </button>
        </div>
        <input
          type="search"
          placeholder="Search by name or phone"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={`${input} mt-3 max-w-xs`}
          aria-label="Search customers"
        />
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse">
            <thead className="bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
              <tr>
                <th className={th}>Name</th>
                <th className={th}>Phone</th>
                <th className={th}>Type</th>
                <th className={th}>City</th>
                <th className={`${th} text-right`}>Advance</th>
                <th className={`${th} text-right`}>Credit limit</th>
                <th className={th} />
              </tr>
            </thead>
            <tbody>
              {visible.map((c) => (
                <tr key={c.id} className="border-t border-neutral-100">
                  <td className={`${td} font-medium`}>{c.name}</td>
                  <td className={td}>{c.phone}</td>
                  <td className={td}>{CUSTOMER_TYPES[c.type] ?? c.type}</td>
                  <td className={td}>{cities.find((x) => x.id === c.cityId)?.name ?? "—"}</td>
                  <td className={`${td} text-right`}>{c.advancePercent}%</td>
                  <td className={`${td} text-right`}>{c.creditLimit.toLocaleString("en-IN")}</td>
                  <td className={`${td} text-right`}>
                    <button
                      type="button"
                      onClick={() => {
                        setAdding(false);
                        setEditing({ ...c, password: "" });
                      }}
                      className={`${btnGhost} ${btnSm}`}
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-sm text-neutral-500">
                    No customers match.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {(adding || editing) && (
        <section className={`${card} p-5`}>
          <h2 className="font-semibold">{editing ? `Edit ${editing.name}` : "Add customer"}</h2>
          <CustomerForm
            key={editing?.id ?? "new"}
            initial={editing ?? fresh(cities[0]?.id ?? 0)}
            cities={cities}
            pending={pending}
            onCancel={() => {
              setAdding(false);
              setEditing(null);
            }}
            onSubmit={submit}
          />
        </section>
      )}
    </div>
  );
}

function CustomerForm({
  initial,
  cities,
  pending,
  onCancel,
  onSubmit,
}: {
  initial: CustomerInput;
  cities: City[];
  pending: boolean;
  onCancel: () => void;
  onSubmit: (c: CustomerInput) => void;
}) {
  const [v, setV] = useState<CustomerInput>(initial);
  const set = <K extends keyof CustomerInput>(k: K, value: CustomerInput[K]) => setV((prev) => ({ ...prev, [k]: value }));

  return (
    <form action={() => onSubmit(v)} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <div>
        <label className={label} htmlFor="c-name">Name</label>
        <input id="c-name" required minLength={2} className={input} value={v.name} onChange={(e) => set("name", e.target.value)} />
      </div>
      <div>
        <label className={label} htmlFor="c-phone">Phone (10 digits)</label>
        <input id="c-phone" required inputMode="numeric" className={input} value={v.phone} onChange={(e) => set("phone", e.target.value)} />
      </div>
      <div>
        <label className={label} htmlFor="c-type">Type</label>
        <select id="c-type" className={input} value={v.type} onChange={(e) => set("type", e.target.value)}>
          {Object.entries(CUSTOMER_TYPES).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className={label} htmlFor="c-city">City</label>
        <select id="c-city" className={input} value={v.cityId} onChange={(e) => set("cityId", Number(e.target.value))}>
          {cities.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className={label} htmlFor="c-adv">Advance required (%)</label>
        <input id="c-adv" type="number" min={0} max={100} required className={input} value={v.advancePercent} onChange={(e) => set("advancePercent", Number(e.target.value))} />
      </div>
      <div>
        <label className={label} htmlFor="c-credit">Credit limit (Rs)</label>
        <input id="c-credit" type="number" min={0} required className={input} value={v.creditLimit} onChange={(e) => set("creditLimit", Number(e.target.value))} />
      </div>
      <div className="sm:col-span-2">
        <label className={label} htmlFor="c-pass">Password {initial.id ? "(leave blank to keep the current one)" : ""}</label>
        <input id="c-pass" type="text" autoComplete="off" minLength={initial.id ? 0 : 6} className={input} value={v.password} onChange={(e) => set("password", e.target.value)} />
      </div>
      <div className="flex gap-2 lg:col-span-3">
        <button type="submit" disabled={pending} className={btnPrimary}>
          {pending ? "Saving…" : "Save customer"}
        </button>
        <button type="button" onClick={onCancel} className={btnGhost}>
          Cancel
        </button>
      </div>
    </form>
  );
}
