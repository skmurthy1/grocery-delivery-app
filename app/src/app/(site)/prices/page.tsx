import type { Metadata } from "next";
import PriceTable from "@/components/price-table";
import { getActiveCityId, getPriceBoard, getSettings } from "@/lib/data";

export const metadata: Metadata = { title: "Today's prices" };

export default async function PricesPage() {
  const cityId = await getActiveCityId();
  const [board, settings] = await Promise.all([getPriceBoard(cityId), getSettings()]);

  const categories = new Map<number, string>();
  for (const b of board) if (!categories.has(b.categoryId)) categories.set(b.categoryId, b.category);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl font-bold tracking-tight">Today&apos;s prices</h1>
      <p className="mt-1 max-w-2xl text-neutral-600">
        The wholesale market rate next to the rate you pay. Add items to the cart, or compare against recorded retail
        quotes.
      </p>
      <div className="mt-6">
        <PriceTable
          items={board}
          categories={[...categories].map(([id, name]) => ({ id, name }))}
          serviceFeePercent={Number(settings.serviceFeePercent)}
        />
      </div>
    </div>
  );
}
