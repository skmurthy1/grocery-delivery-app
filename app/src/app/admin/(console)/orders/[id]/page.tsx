import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import AdminOrderPanel from "@/components/admin-order-panel";
import { getOrder } from "@/lib/data";
import { prettyDate } from "@/lib/dates";
import { fmtQty, inr, r2 } from "@/lib/pricing";
import type { OrderStatus } from "@/db/schema";
import { card, td, th } from "@/lib/ui";

export const metadata: Metadata = { title: "Order" };

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = await getOrder(Number(id));
  if (!order) notFound();
  const balance = r2(Math.max(0, order.total - order.amountPaid));

  return (
    <div>
      <Link href="/admin/orders" className="text-sm font-semibold text-neutral-600 hover:text-neutral-900">
        All orders
      </Link>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{order.orderNo}</h1>
          <p className="mt-1 text-sm text-neutral-600">
            {order.customerName} ({order.customerPhone}), advance {order.customerAdvancePercent}%
          </p>
          <p className="mt-1 text-sm text-neutral-600">
            Event {prettyDate(order.eventDate)}, delivery {order.deliverySlot}
          </p>
          <p className="mt-1 text-sm text-neutral-600">{order.address}</p>
          {order.notes && <p className="mt-1 text-sm text-neutral-600">Notes: {order.notes}</p>}
        </div>
        <dl className="num rounded-2xl bg-neutral-900 p-4 text-sm text-white">
          <div className="flex justify-between gap-6">
            <dt className="text-neutral-300">Total</dt>
            <dd className="font-semibold">{inr(order.total)}</dd>
          </div>
          <div className="flex justify-between gap-6">
            <dt className="text-neutral-300">Paid</dt>
            <dd className="font-semibold">{inr(order.amountPaid)}</dd>
          </div>
          <div className="flex justify-between gap-6">
            <dt className="text-neutral-300">Balance</dt>
            <dd className="font-semibold">{inr(balance)}</dd>
          </div>
        </dl>
      </div>

      <div className={`${card} mt-6 overflow-x-auto`}>
        <table className="w-full min-w-[640px] border-collapse">
          <thead className="bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
            <tr>
              <th className={th}>Item</th>
              <th className={`${th} text-right`}>Qty</th>
              <th className={`${th} text-right`}>Market rate</th>
              <th className={`${th} text-right`}>Delivered rate</th>
              <th className={`${th} text-right`}>GST</th>
              <th className={`${th} text-right`}>Amount</th>
            </tr>
          </thead>
          <tbody className="num">
            {order.items.map((l) => (
              <tr key={l.id} className="border-t border-neutral-100">
                <td className={td}>
                  <span className="font-medium">{l.name}</span>
                  <span className="block text-xs text-neutral-500">{l.proof.length} photo{l.proof.length === 1 ? "" : "s"}</span>
                </td>
                <td className={`${td} text-right`}>{fmtQty(l.qty, l.unit)}</td>
                <td className={`${td} text-right text-neutral-600`}>{inr(l.mandiRate)}</td>
                <td className={`${td} text-right font-medium`}>{inr(l.deliveredRate)}</td>
                <td className={`${td} text-right text-neutral-600`}>{l.gstRate > 0 ? `${l.gstRate}%` : "nil"}</td>
                <td className={`${td} text-right font-medium`}>{inr(l.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6">
        <AdminOrderPanel
          orderId={order.id}
          status={order.status as OrderStatus}
          lines={order.items.map((l) => ({ id: l.id, name: l.name, proof: l.proof }))}
          payments={order.payments.map((p) => ({ id: p.id, amount: p.amount, method: p.method, reference: p.reference, status: p.status }))}
          balance={balance}
        />
      </div>
    </div>
  );
}
