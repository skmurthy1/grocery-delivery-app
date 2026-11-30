"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveSettings } from "@/app/actions/admin";
import type { SettingKey } from "@/db/schema";
import { btnPrimary, card, input, label } from "@/lib/ui";

const NUMERIC: { key: SettingKey; title: string; help: string }[] = [
  { key: "serviceFeePercent", title: "Service fee (%)", help: "Applied to the items value before GST. The same for every customer." },
  { key: "deliveryFlatFee", title: "Delivery fee (Rs)", help: "Charged per order below the free-delivery threshold." },
  { key: "deliveryFreeAbove", title: "Free delivery above (Rs)", help: "Items value before GST at which delivery becomes free." },
  { key: "feeGstPercent", title: "GST on fees (%)", help: "GST charged on the service fee and delivery fee." },
  { key: "variationCapPercent", title: "Fresh item variation cap (%)", help: "The most a fresh item can move between order and delivery morning." },
];

export default function SettingsForm({ initial }: { initial: Record<SettingKey, string> }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [v, setV] = useState<Record<SettingKey, string>>(initial);

  return (
    <form
      action={() => {
        setMessage(null);
        startTransition(async () => {
          const r = await saveSettings(v);
          setMessage(r.ok ? "Settings saved." : (r.error ?? "Could not save."));
          if (r.ok) router.refresh();
        });
      }}
      className={`${card} max-w-2xl space-y-5 p-5`}
    >
      <div>
        <label className={label} htmlFor="s-name">Business name</label>
        <input id="s-name" required className={input} value={v.businessName} onChange={(e) => setV((p) => ({ ...p, businessName: e.target.value }))} />
      </div>
      <div>
        <label className={label} htmlFor="s-upi">UPI ID for payments</label>
        <input id="s-upi" required className={input} value={v.upiId} onChange={(e) => setV((p) => ({ ...p, upiId: e.target.value }))} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {NUMERIC.map((n) => (
          <div key={n.key}>
            <label className={label} htmlFor={`s-${n.key}`}>{n.title}</label>
            <input
              id={`s-${n.key}`}
              type="number"
              min={0}
              step="0.01"
              required
              className={input}
              value={v[n.key]}
              onChange={(e) => setV((p) => ({ ...p, [n.key]: e.target.value }))}
            />
            <p className="mt-1 text-xs text-neutral-500">{n.help}</p>
          </div>
        ))}
      </div>
      {message && (
        <p className="rounded-lg bg-neutral-900 p-3 text-sm font-medium text-white" role="status">
          {message}
        </p>
      )}
      <button type="submit" disabled={pending} className={btnPrimary}>
        {pending ? "Saving…" : "Save settings"}
      </button>
    </form>
  );
}
