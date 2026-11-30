import type { Metadata } from "next";
import CustomersManager from "@/components/admin-customers";
import { getCities } from "@/lib/data";
import { db } from "@/db";
import { customers } from "@/db/schema";
import { desc } from "drizzle-orm";

export const metadata: Metadata = { title: "Customers" };

export default async function AdminCustomersPage() {
  const [rows, cities] = await Promise.all([
    db
      .select({
        id: customers.id,
        name: customers.name,
        phone: customers.phone,
        type: customers.type,
        cityId: customers.cityId,
        advancePercent: customers.advancePercent,
        creditLimit: customers.creditLimit,
      })
      .from(customers)
      .orderBy(desc(customers.id)),
    getCities(),
  ]);

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Customers</h1>
      <p className="mt-1 text-sm text-neutral-600">Who can log in, how much advance they pay, and their credit limit.</p>
      <div className="mt-4">
        <CustomersManager customers={rows} cities={cities.map((c) => ({ id: c.id, name: c.name }))} />
      </div>
    </div>
  );
}
