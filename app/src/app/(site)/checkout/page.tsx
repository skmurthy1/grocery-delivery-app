import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CheckoutForm, type CartProduct } from "@/components/cart";
import { getActiveCityId, getCurrentCustomer, getFeeSettings, getPriceBoard } from "@/lib/data";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const customer = await getCurrentCustomer();
  if (!customer) redirect("/login?next=/checkout");

  const cityId = await getActiveCityId();
  const [board, fees] = await Promise.all([getPriceBoard(cityId, 1), getFeeSettings()]);
  const products: CartProduct[] = board.map((b) => ({
    id: b.id,
    name: b.name,
    unit: b.unit,
    stepQty: b.stepQty,
    rate: b.rate,
    gstRate: b.gstRate,
    isPerishable: b.isPerishable,
  }));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl font-bold tracking-tight">Checkout</h1>
      <p className="mt-1 text-neutral-600">Event details and delivery slot for this order.</p>
      <div className="mt-6">
        <CheckoutForm
          products={products}
          fees={fees}
          customerName={customer.name}
          advancePercent={customer.advancePercent}
        />
      </div>
    </div>
  );
}
