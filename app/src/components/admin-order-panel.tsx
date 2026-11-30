"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { recordPayment, setPaymentStatus, updateOrderStatus, uploadWeightProof } from "@/app/actions/admin";
import { ORDER_FLOW, type OrderStatus } from "@/db/schema";
import { inr } from "@/lib/pricing";
import { btnDanger, btnGhost, btnPrimary, btnSm, input, label } from "@/lib/ui";

const NEXT_LABEL: Record<string, string> = {
  advance_paid: "Mark advance received",
  procured: "Mark purchased at the market",
  out_for_delivery: "Mark out for delivery",
  delivered: "Mark delivered",
};

export default function AdminOrderPanel({
  orderId,
  status,
  lines,
  payments,
  balance,
}: {
  orderId: number;
  status: OrderStatus;
  lines: { id: number; name: string; proof: string[] }[];
  payments: { id: number; amount: number; method: string; reference: string; status: string }[];
  balance: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("upi");
  const [reference, setReference] = useState("");

  const run = (work: () => Promise<{ ok: boolean; error?: string }>, done: string) => {
    setMessage(null);
    startTransition(async () => {
      const result = await work();
      setMessage(result.ok ? done : (result.error ?? "Could not save."));
      if (result.ok) router.refresh();
    });
  };

  const index = ORDER_FLOW.indexOf(status);
  const next = index >= 0 && index < ORDER_FLOW.length - 1 ? ORDER_FLOW[index + 1] : null;
  const pendingPayments = payments.filter((p) => p.status === "pending");

  return (
    <div className="space-y-6">
      {message && (
        <p className="rounded-lg bg-neutral-900 p-3 text-sm font-medium text-white" role="status">
          {message}
        </p>
      )}

      <section className="rounded-2xl border border-neutral-200 bg-white p-5">
        <h2 className="font-semibold">Status</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {next ? (
            <button type="button" disabled={pending} onClick={() => run(() => updateOrderStatus(orderId, next), `Order marked ${NEXT_LABEL[next]?.replace("Mark ", "").toLowerCase()}.`)} className={btnPrimary}>
              {NEXT_LABEL[next]}
            </button>
          ) : (
            <p className="text-sm text-neutral-600">
              {status === "delivered" ? "This order is delivered." : status === "cancelled" ? "This order is cancelled." : "No further step."}
            </p>
          )}
          {status !== "delivered" && status !== "cancelled" && (
            <button type="button" disabled={pending} onClick={() => run(() => updateOrderStatus(orderId, "cancelled"), "Order cancelled.")} className={btnDanger}>
              Cancel order
            </button>
          )}
        </div>
      </section>

      {pendingPayments.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <h2 className="font-semibold text-amber-900">Payments waiting for confirmation</h2>
          <ul className="mt-3 space-y-2">
            {pendingPayments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-3 text-sm ring-1 ring-amber-200">
                <span className="num font-medium">
                  {inr(p.amount)} <span className="font-normal text-neutral-500">{p.reference}</span>
                </span>
                <span className="flex gap-2">
                  <button type="button" disabled={pending} onClick={() => run(() => setPaymentStatus(p.id, "confirmed"), "Payment confirmed.")} className={`${btnPrimary} ${btnSm}`}>
                    Confirm
                  </button>
                  <button type="button" disabled={pending} onClick={() => run(() => setPaymentStatus(p.id, "rejected"), "Payment rejected and removed.")} className={`${btnGhost} ${btnSm}`}>
                    Reject
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-2xl border border-neutral-200 bg-white p-5">
        <h2 className="font-semibold">Record a payment</h2>
        <p className="num mt-1 text-sm text-neutral-600">Balance due: {inr(balance)}</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-[140px_140px_1fr_auto] sm:items-end">
          <div>
            <label className={label} htmlFor="payAmount">Amount (Rs)</label>
            <input id="payAmount" type="number" min={1} step="0.01" className={input} value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div>
            <label className={label} htmlFor="payMethod">Method</label>
            <select id="payMethod" className={input} value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="bank">Bank transfer</option>
            </select>
          </div>
          <div>
            <label className={label} htmlFor="payRef">Reference</label>
            <input id="payRef" className={input} value={reference} onChange={(e) => setReference(e.target.value)} />
          </div>
          <button
            type="button"
            disabled={pending || !(Number(amount) > 0)}
            onClick={() => {
              const a = Number(amount);
              run(async () => {
                const r = await recordPayment({ orderId, amount: a, method, reference });
                if (r.ok) {
                  setAmount("");
                  setReference("");
                }
                return r;
              }, "Payment recorded.");
            }}
            className={btnPrimary}
          >
            Record
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-neutral-200 bg-white p-5">
        <h2 className="font-semibold">Weight proof</h2>
        <p className="mt-1 text-sm text-neutral-600">Attach the scale photo for each line. The customer sees these on the order.</p>
        <ul className="mt-3 divide-y divide-neutral-100">
          {lines.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
              <span className="text-sm font-medium">{l.name}</span>
              <span className="flex items-center gap-2">
                {l.proof.map((src) => (
                  <a key={src} href={src} target="_blank" rel="noreferrer">
                    {/* Uploaded weighing photos are local files written by the admin. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt={`Weighing photo for ${l.name}`} className="h-12 w-16 rounded-md border border-neutral-200 object-cover" />
                  </a>
                ))}
                <ProofUpload lineId={l.id} onDone={(msg) => setMessage(msg)} />
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function ProofUpload({ lineId, onDone }: { lineId: number; onDone: (message: string) => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const upload = (formData: FormData) => {
    startTransition(async () => {
      const result = await uploadWeightProof(lineId, formData);
      onDone(result.ok ? "Photo attached." : (result.error ?? "Upload failed."));
      if (result.ok) router.refresh();
    });
  };

  return (
    <form action={upload} className="flex items-center gap-2">
      <input type="file" name="file" accept="image/jpeg,image/png,image/webp" required disabled={pending} className="text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-neutral-100 file:px-2.5 file:py-1.5 file:text-xs file:font-semibold" aria-label="Upload weighing photo" />
      <button type="submit" disabled={pending} className={`${btnGhost} ${btnSm}`}>
        {pending ? "Uploading…" : "Upload"}
      </button>
    </form>
  );
}
