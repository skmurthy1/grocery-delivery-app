import type { Metadata } from "next";
import ItemsManager from "@/components/admin-items";
import { db } from "@/db";
import { categories, itemPrices, items } from "@/db/schema";
import { desc, eq } from "drizzle-orm";

export const metadata: Metadata = { title: "Items" };

export default async function AdminItemsPage() {
  const [cats, rows] = await Promise.all([
    db.select().from(categories).orderBy(categories.sort),
    db
      .select({
        id: items.id,
        categoryId: items.categoryId,
        category: categories.name,
        name: items.name,
        nameLocal: items.nameLocal,
        unit: items.unit,
        defaultQty: items.defaultQty,
        stepQty: items.stepQty,
        hsnCode: items.hsnCode,
        gstRate: items.gstRate,
        isPerishable: items.isPerishable,
        isActive: items.isActive,
      })
      .from(items)
      .innerJoin(categories, eq(items.categoryId, categories.id))
      .orderBy(categories.sort, items.name),
  ]);

  const counts = new Map<number, number>();
  for (const r of rows) counts.set(r.categoryId, (counts.get(r.categoryId) ?? 0) + 1);

  const last = await db
    .select({ itemId: itemPrices.itemId, priceDate: itemPrices.priceDate })
    .from(itemPrices)
    .orderBy(itemPrices.itemId, desc(itemPrices.priceDate));
  const lastByItem = new Map<number, string>();
  for (const p of last) if (!lastByItem.has(p.itemId)) lastByItem.set(p.itemId, p.priceDate);

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Items</h1>
      <p className="mt-1 text-sm text-neutral-600">The catalogue, units, GST rates and the markup for each category.</p>
      <p className="mt-1 text-xs text-neutral-500">HSN and GST values are what you enter here. Confirm them with your accountant before going live.</p>
      <div className="mt-4">
        <ItemsManager
          categories={cats.map((c) => ({ id: c.id, name: c.name, markupPercent: c.markupPercent, count: counts.get(c.id) ?? 0 }))}
          items={rows.map((r) => ({ ...r, priceDate: lastByItem.get(r.id) ?? null }))}
        />
      </div>
    </div>
  );
}
