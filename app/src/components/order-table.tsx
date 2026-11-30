import Link from "next/link";
import StatusBadge from "@/components/status-badge";
import type { OrderWithLines } from "@/lib/data";
import { prettyDate } from "@/lib/dates";
import { inr } from "@/lib/pricing";
import { card, td, th } from "@/lib/ui";

/** Order list shared by the customer pages and the admin. */
export default function OrderTable({
  orders,
  basePath,
  showCustomer = false,
}: {
  orders: OrderWithLines[];
  basePath: string;
  showCustomer?: boolean;
}) {
  if (orders.length === 0) {
    return <div className={`${card} p-8 text-center text-sm text-neutral-500`}>No orders to show.</div>;
  }
  return (
    <div className={`${card} overflow-x-auto`}>
      <table className="w-full min-w-[640px] border-collapse">
        <thead className="bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
          <tr>
            <th className={th}>Order</th>
            {showCustomer && <th className={th}>Customer</th>}
            <th className={th}>Event date</th>
            <th className={th}>Items</th>
            <th className={`${th} text-right`}>Total</th>
            <th className={`${th} text-right`}>Paid</th>
            <th className={th}>Status</th>
          </tr>
        </thead>
        <tbody className="num">
          {orders.map((o) => (
            <tr key={o.id} className="border-t border-neutral-100 hover:bg-neutral-50/60">
              <td className={td}>
                <Link href={`${basePath}/${o.id}`} className="font-semibold text-emerald-700 hover:underline">
                  {o.orderNo}
                </Link>
                <span className="block text-xs font-normal text-neutral-500">{o.deliverySlot}</span>
              </td>
              {showCustomer && (
                <td className={td}>
                  <span className="font-medium">{o.customerName}</span>
                  <span className="block text-xs text-neutral-500">{o.customerPhone}</span>
                </td>
              )}
              <td className={td}>{prettyDate(o.eventDate)}</td>
              <td className={td}>{o.items.length} lines</td>
              <td className={`${td} text-right font-medium`}>{inr(o.total)}</td>
              <td className={`${td} text-right text-neutral-600`}>{inr(o.amountPaid)}</td>
              <td className={td}>
                <StatusBadge status={o.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
