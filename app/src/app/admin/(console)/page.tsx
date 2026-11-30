import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { orders, payments } from "@/db/schema";
import OrderTable from "@/components/order-table";
import { card } from "@/lib/ui";
import { listOrders } from "@/lib/data";
import { addDays, prettyDate, todayIST } from "@/lib/dates";
import { inr } from "@/lib/pricing";

export const metadata = { title: "Dashboard" };

export default async function AdminDashboardPage() {
  const today = todayIST();
  const tomorrow = addDays(today, 1);

  const [openCount, pendingPayments, tomorrowOrders, month] = await Promise.all([
    db.select({ n: sql<number>`count(*)` }).from(orders).where(inArray(orders.status, ["placed", "advance_paid", "procured", "out_for_delivery"])),
    db.select({ n: sql<number>`count(*)`, amount: sql<number>`coalesce(sum(${payments.amount}), 0)` }).from(payments).where(eq(payments.status, "pending")),
    db.select({ n: sql<number>`count(*)` }).from(orders).where(and(eq(orders.eventDate, tomorrow), ne(orders.status, "cancelled"))),
    db
      .select({ n: sql<number>`count(*)`, value: sql<number>`coalesce(sum(${orders.total}), 0)` })
      .from(orders)
      .where(
        and(
          sql`${orders.createdAt} >= ${Math.floor(new Date(today + "T00:00:00+05:30").getTime() / 1000)}`,
          ne(orders.status, "cancelled"),
        ),
      ),
  ]);

  const recent = await listOrders({ ids: (await db.select({ id: orders.id }).from(orders).orderBy(sql`${orders.id} desc`).limit(8)).map((r) => r.id) });

  const stats = [
    ["Open orders", String(openCount[0]?.n ?? 0), "not yet delivered"],
    ["Payments to confirm", String(pendingPayments[0]?.n ?? 0), `${inr(Number(pendingPayments[0]?.amount ?? 0))} reported by customers`],
    ["Deliveries tomorrow", String(tomorrowOrders[0]?.n ?? 0), prettyDate(tomorrow)],
    ["Orders this month", String(month[0]?.n ?? 0), `${inr(Number(month[0]?.value ?? 0))} order value`],
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([title, value, note]) => (
          <div key={title} className={`${card} p-4`}>
            <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">{title}</p>
            <p className="num mt-1 text-3xl font-black text-neutral-900">{value}</p>
            <p className="mt-1 text-xs text-neutral-500">{note}</p>
          </div>
        ))}
      </div>
      <h2 className="mt-8 text-lg font-semibold">Recent orders</h2>
      <div className="mt-3">
        <OrderTable orders={recent} basePath="/admin/orders" showCustomer />
      </div>
    </div>
  );
}
