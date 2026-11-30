import type { Metadata } from "next";
import Link from "next/link";
import OrderTable from "@/components/order-table";
import { ORDER_FLOW } from "@/db/schema";
import { listOrders } from "@/lib/data";

export const metadata: Metadata = { title: "Orders" };

const TABS = ["all", ...ORDER_FLOW, "cancelled"] as const;

export default async function AdminOrdersPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const filter = TABS.find((t) => t === status) ?? "all";
  const all = await listOrders();
  const list = filter === "all" ? all : all.filter((o) => o.status === filter);

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Orders</h1>
      <nav className="mt-4 flex flex-wrap gap-1.5">
        {TABS.map((t) => (
          <Link
            key={t}
            href={t === "all" ? "/admin/orders" : `/admin/orders?status=${t}`}
            className={`rounded-full px-3 py-1.5 text-sm font-medium capitalize ring-1 ${
              filter === t ? "bg-neutral-900 text-white ring-neutral-900" : "bg-white text-neutral-700 ring-neutral-300 hover:ring-neutral-500"
            }`}
          >
            {t === "all" ? "All" : t.replaceAll("_", " ")}
            <span className="num ml-1.5 text-xs opacity-70">
              {t === "all" ? all.length : all.filter((o) => o.status === t).length}
            </span>
          </Link>
        ))}
      </nav>
      <div className="mt-4">
        <OrderTable orders={list} basePath="/admin/orders" showCustomer />
      </div>
    </div>
  );
}
