import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import PayPanel from "@/components/pay-panel";
import StatusBadge from "@/components/status-badge";
import { getOrder, getCurrentCustomer, getSettings } from "@/lib/data";
import { prettyDate } from "@/lib/dates";
import { fmtQty, inr, r2 } from "@/lib/pricing";
import { ORDER_FLOW } from "@/db/schema";
import { btnGhost, card, td, th } from "@/lib/ui";

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const orderId = Number(id);
  const [customer, order, settings] = await Promise.all([getCurrentCustomer(), getOrder(orderId), getSettings()]);

  if (!customer) redirect(`/login?next=/orders/${orderId}`);
  if (!order || order.customerId !== customer.id) notFound();

  const balance = r2(Math.max(0, order.total - order.amountPaid));
  const advanceDue = r2((order.total * order.customerAdvancePercent) / 100);
  const pendingPayments = order.payments.filter((p) => p.status === "pending").reduce((s, p) => s + p.amount, 0);
  const active = order.status !== "cancelled";
  const stepIndex = ORDER_FLOW.indexOf(order.status as (typeof ORDER_FLOW)[number]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Link href="/orders" className="text-sm font-semibold text-neutral-600 hover:text-neutral-900">
        All orders
      </Link>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{order.orderNo}</h1>
          <p className="mt-1 text-neutral-600">
            Event on {prettyDate(order.eventDate)}, delivery {order.deliverySlot}
          </p>
        </div>
        <StatusBadge status={order.status} />
      </div>

      {active && stepIndex >= 0 && (
        <ol className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {ORDER_FLOW.map((s, i) => (
            <li
              key={s}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                i < stepIndex
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : i === stepIndex
                    ? "border-emerald-700 bg-white text-emerald-800 ring-1 ring-emerald-700"
                    : "border-neutral-200 bg-white text-neutral-400"
              }`}
            >
              {s === "placed" && "Order placed"}
              {s === "advance_paid" && "Advance received"}
              {s === "procured" && "Bought at the market"}
              {s === "out_for_delivery" && "Out for delivery"}
              {s === "delivered" && "Delivered"}
            </li>
          ))}
        </ol>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <section className={`${card} overflow-x-auto`}>
            <h2 className="px-4 pt-4 font-semibold">Bill</h2>
            <table className="mt-3 w-full min-w-[560px] border-collapse">
              <thead className="bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
                <tr>
                  <th className={th}>Item</th>
                  <th className={`${th} text-right`}>Qty</th>
                  <th className={`${th} text-right`}>Market rate</th>
                  <th className={`${th} text-right`}>Your rate</th>
                  <th className={`${th} text-right`}>GST</th>
                  <th className={`${th} text-right`}>Amount</th>
                </tr>
              </thead>
              <tbody className="num">
                {order.items.map((l) => (
                  <tr key={l.id} className="border-t border-neutral-100 align-top">
                    <td className={td}>
                      <span className="font-medium text-neutral-900">{l.name}</span>
                      {l.proof.length > 0 && (
                        <span className="mt-1 flex flex-wrap gap-1.5">
                          {l.proof.map((src) => (
                            <a key={src} href={src} target="_blank" rel="noreferrer">
                              {/* Uploaded weighing photos are local files written by the admin. */}
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={src}
                                alt={`Weighing photo for ${l.name}`}
                                className="h-14 w-20 rounded-md border border-neutral-200 object-cover"
                              />
                            </a>
                          ))}
                        </span>
                      )}
                    </td>
                    <td className={`${td} text-right`}>{fmtQty(l.qty, l.unit)}</td>
                    <td className={`${td} text-right text-neutral-600`}>{inr(l.mandiRate)}</td>
                    <td className={`${td} text-right font-medium`}>{inr(l.deliveredRate)}</td>
                    <td className={`${td} text-right text-neutral-600`}>
                      {l.gstRate > 0 ? `${l.gstRate}%` : "nil"}
                    </td>
                    <td className={`${td} text-right font-medium`}>{inr(l.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <dl className="mx-4 mb-4 mt-3 max-w-sm space-y-1.5 border-t border-neutral-200 pt-3 text-sm lg:ml-auto">
              <div className="flex justify-between">
                <dt className="text-neutral-600">Items (before GST)</dt>
                <dd className="num font-medium">{inr(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-neutral-600">Service fee</dt>
                <dd className="num font-medium">{inr(order.serviceFee)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-neutral-600">Delivery</dt>
                <dd className="num font-medium">{order.deliveryFee === 0 ? "Free" : inr(order.deliveryFee)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-neutral-600">CGST</dt>
                <dd className="num font-medium">{inr(order.cgst)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-neutral-600">SGST</dt>
                <dd className="num font-medium">{inr(order.sgst)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-neutral-600">GST on fees</dt>
                <dd className="num font-medium">{inr(order.feeGst)}</dd>
              </div>
              <div className="flex justify-between border-t border-neutral-200 pt-2 text-base">
                <dt className="font-semibold">Total</dt>
                <dd className="num font-black text-emerald-800">{inr(order.total)}</dd>
              </div>
            </dl>
          </section>

          <section className={`${card} p-5`}>
            <h2 className="font-semibold">Delivery</h2>
            <p className="mt-1 text-sm text-neutral-600">{order.address}</p>
            {order.notes && <p className="mt-2 text-sm text-neutral-600">Notes: {order.notes}</p>}
          </section>
        </div>

        <aside className="space-y-4">
          {active && balance > 0 && (
            <PayPanel
              orderId={order.id}
              orderNo={order.orderNo}
              balance={balance}
              advanceDue={Math.min(advanceDue, balance)}
              upiId={settings.upiId}
              businessName={settings.businessName}
            />
          )}
          <div className={`${card} p-5`}>
            <h2 className="font-semibold">Payments</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {order.payments.length === 0 && <li className="text-neutral-500">No payments recorded yet.</li>}
              {order.payments.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2">
                  <span className="num">
                    {inr(p.amount)}
                    <span className="block text-xs text-neutral-500">
                      {p.method.toUpperCase()}
                      {p.reference ? ` ${p.reference}` : ""}
                    </span>
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      p.status === "confirmed" ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {p.status === "confirmed" ? "Confirmed" : "Awaiting confirmation"}
                  </span>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1 border-t border-neutral-200 pt-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-neutral-600">Paid</dt>
                <dd className="num font-medium">{inr(order.amountPaid)}</dd>
              </div>
              {pendingPayments > 0 && (
                <div className="flex justify-between">
                  <dt className="text-neutral-600">Awaiting confirmation</dt>
                  <dd className="num font-medium">{inr(pendingPayments)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-neutral-600">Balance</dt>
                <dd className="num font-semibold">{inr(balance)}</dd>
              </div>
            </dl>
          </div>
          <Link href="/prices" className={`${btnGhost} w-full`}>
            Start another order
          </Link>
        </aside>
      </div>
    </div>
  );
}
