import type { Metadata } from "next";
import { CartView, type CartProduct } from "@/components/cart";
import { getActiveCityId, getFeeSettings, getPriceBoard } from "@/lib/data";

export const metadata: Metadata = { title: "Cart" };

function toProducts(board: Awaited<ReturnType<typeof getPriceBoard>>): CartProduct[] {
  return board.map((b) => ({
    id: b.id,
    name: b.name,
    unit: b.unit,
    stepQty: b.stepQty,
    rate: b.rate,
    gstRate: b.gstRate,
    isPerishable: b.isPerishable,
  }));
}

export default async function CartPage() {
  const cityId = await getActiveCityId();
  const [board, fees] = await Promise.all([getPriceBoard(cityId, 1), getFeeSettings()]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl font-bold tracking-tight">Your cart</h1>
      <p className="mt-1 text-neutral-600">Change quantities, remove items, then check out.</p>
      <div className="mt-6">
        <CartView products={toProducts(board)} fees={fees} />
      </div>
    </div>
  );
}
