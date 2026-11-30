import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import OrderTable from "@/components/order-table";
import { getCurrentCustomer, listOrders } from "@/lib/data";
import { btnPrimary } from "@/lib/ui";

export const metadata: Metadata = { title: "My orders" };

export default async function OrdersPage() {
  const customer = await getCurrentCustomer();
  if (!customer) redirect("/login?next=/orders");
  const orders = await listOrders({ customerId: customer.id });

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">My orders</h1>
          <p className="mt-1 text-neutral-600">Open an order to see the bill, payments and weighing photos.</p>
        </div>
        <Link href="/prices" className={btnPrimary}>
          New order
        </Link>
      </div>
      <div className="mt-6">
        <OrderTable orders={orders} basePath="/orders" />
      </div>
    </div>
  );
}
