import type { Metadata } from "next";
import Link from "next/link";
import AdminPriceSheet from "@/components/admin-price-sheet";
import { getCities } from "@/lib/data";
import { getAdminPriceBoard } from "@/lib/queries";
import { todayIST } from "@/lib/dates";
import { btnGhost } from "@/lib/ui";

export const metadata: Metadata = { title: "Today's prices" };

export default async function AdminPricesPage({ searchParams }: { searchParams: Promise<{ city?: string }> }) {
  const { city } = await searchParams;
  const cities = await getCities();
  const cityId = cities.some((c) => c.id === Number(city)) ? Number(city) : (cities[0]?.id ?? 0);
  const rows = cityId ? await getAdminPriceBoard(cityId) : [];
  const date = todayIST();

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Today&apos;s prices</h1>
          <p className="text-sm text-neutral-600">Enter the market rates your buyer reports each morning, then publish.</p>
        </div>
        <div className="flex gap-2">
          {cities.length > 1 && (
            <nav className="flex gap-1">
              {cities.map((c) => (
                <Link
                  key={c.id}
                  href={`/admin/prices?city=${c.id}`}
                  className={`rounded-lg px-3 py-2 text-sm font-medium ring-1 ${c.id === cityId ? "bg-neutral-900 text-white ring-neutral-900" : "bg-white text-neutral-700 ring-neutral-300"}`}
                >
                  {c.name}
                </Link>
              ))}
            </nav>
          )}
          <Link href="/prices" className={btnGhost}>
            View as customer
          </Link>
        </div>
      </div>
      <div className="mt-4">
        <AdminPriceSheet cityId={cityId} date={date} rows={rows} />
      </div>
    </div>
  );
}
