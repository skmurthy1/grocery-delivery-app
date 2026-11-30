"use client";

import { useState, useTransition } from "react";
import { claimPayment } from "@/app/actions/site";
import { btnGhost, btnPrimary, input } from "@/lib/ui";
import { inr, r2 } from "@/lib/pricing";

export default function PayPanel({
  orderId,
  orderNo,
  balance,
  advanceDue,
  upiId,
  businessName,
}: {
  orderId: number;
  orderNo: string;
  balance: number;
  advanceDue: number;
  upiId: string;
  businessName: string;
}) {
  const [amount, setAmount] = useState(String(Math.min(balance, Math.max(advanceDue, 0)) || balance));
  const [reference, setReference] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const value = r2(Number(amount) || 0);
  const upiLink = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(businessName)}&am=${value}&cu=INR&tn=${encodeURIComponent(orderNo)}`;

  const submit = () => {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await claimPayment(orderId, value, reference);
      if (!result.ok) setError(result.error ?? "Could not record the payment.");
      else {
        setMessage(`Noted Rs ${value.toLocaleString("en-IN")}. We will confirm it once it shows in our account.`);
        setReference("");
      }
    });
  };

  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-5">
      <p className="font-semibold">Pay by UPI</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="payAmount" className="mb-1 block text-xs font-semibold text-neutral-600">
            Amount (Rs)
          </label>
          <input
            id="payAmount"
            type="number"
            min={1}
            max={balance}
            step="0.01"
            className={input}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="payRef" className="mb-1 block text-xs font-semibold text-neutral-600">
            UPI reference (last 4 digits or UTR)
          </label>
          <input
            id="payRef"
            className={input}
            value={reference}
            maxLength={60}
            onChange={(e) => setReference(e.target.value)}
          />
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <a href={upiLink} className={btnPrimary}>
          Open UPI app for {inr(value)}
        </a>
        <button type="button" disabled={pending || !reference.trim() || value < 1} onClick={submit} className={btnGhost}>
          {pending ? "Saving…" : "I have paid"}
        </button>
      </div>
      <p className="mt-2 text-xs text-neutral-500">
        To: {upiId}. After paying, enter the reference and press &quot;I have paid&quot;.
      </p>
      {error && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm font-medium text-red-700 ring-1 ring-red-200">{error}</p>}
      {message && (
        <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm font-medium text-amber-900 ring-1 ring-amber-200">{message}</p>
      )}
    </div>
  );
}
