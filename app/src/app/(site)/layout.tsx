import Link from "next/link";
import { CartProvider } from "@/components/cart-store";
import SiteHeader from "@/components/site-header";
import { getActiveCityId, getCities, getCurrentCustomer, getSettings } from "@/lib/data";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [cityId, cities, settings, customer] = await Promise.all([
    getActiveCityId(),
    getCities(),
    getSettings(),
    getCurrentCustomer(),
  ]);

  return (
    <CartProvider>
      <SiteHeader
        cities={cities.map((c) => ({ id: c.id, name: c.name }))}
        activeCityId={cityId}
        businessName={settings.businessName}
        customerName={customer?.name ?? null}
      />
      <main className="min-h-[60vh]">{children}</main>
      <footer className="mt-16 border-t border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-neutral-600 sm:flex-row sm:items-center sm:justify-between">
          <p>
            <span className="font-semibold text-neutral-900">{settings.businessName}</span>. Wholesale market rates,
            a stated service fee, and a photo of every weighing.
          </p>
          <p className="flex gap-4">
            <Link href="/about" className="hover:text-neutral-900">
              About us
            </Link>
            <Link href="/prices" className="hover:text-neutral-900">
              Today&apos;s prices
            </Link>
            <Link href="/estimator" className="hover:text-neutral-900">
              Event estimator
            </Link>
            <Link href="/orders" className="hover:text-neutral-900">
              My orders
            </Link>
          </p>
        </div>
      </footer>
    </CartProvider>
  );
}
