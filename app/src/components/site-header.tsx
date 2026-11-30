"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import Link from "next/link";
import { useCart } from "@/components/cart-store";
import { setCity, logout } from "@/app/actions/site";

export default function SiteHeader({
  cities,
  activeCityId,
  businessName,
  customerName,
}: {
  cities: { id: number; name: string }[];
  activeCityId: number;
  businessName: string;
  customerName: string | null;
}) {
  const router = useRouter();
  const { count, ready } = useCart();
  const [pending, startTransition] = useTransition();

  const changeCity = (id: number) => {
    startTransition(async () => {
      await setCity(id);
      router.refresh();
    });
  };

  const links = [
    { href: "/prices", label: "Today's prices" },
    { href: "/estimator", label: "Event estimator" },
    { href: "/#how-it-works", label: "How it works" },
    { href: "/about", label: "About" },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
        <Link href="/" className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-700 text-lg font-black text-white">
            M
          </span>
          <span className="text-lg font-extrabold tracking-tight">{businessName}</span>
        </Link>

        <nav className="ml-4 hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="rounded-lg px-3 py-2 text-sm font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {cities.length > 1 && (
            <select
              aria-label="City"
              value={activeCityId}
              onChange={(e) => changeCity(Number(e.target.value))}
              disabled={pending}
              className="h-10 rounded-lg border border-neutral-300 bg-white px-2 text-sm"
            >
              {cities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}

          {customerName ? (
            <>
              <Link
                href="/orders"
                className="hidden h-10 items-center rounded-lg px-3 text-sm font-medium text-neutral-700 hover:bg-neutral-100 sm:flex"
              >
                {customerName}
              </Link>
              <form action={logout}>
                <button type="submit" className="hidden h-10 rounded-lg px-3 text-sm text-neutral-600 hover:bg-neutral-100 sm:block">
                  Log out
                </button>
              </form>
            </>
          ) : (
            <Link
              href="/login"
              className="hidden h-10 items-center rounded-lg border border-neutral-300 bg-white px-3 text-sm font-semibold hover:border-neutral-500 sm:flex"
            >
              Log in
            </Link>
          )}

          <Link
            href="/cart"
            className="relative inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-700 px-3 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            Cart
            {ready && count > 0 && (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-amber-400 px-1 text-xs font-bold text-neutral-900">
                {count}
              </span>
            )}
          </Link>
        </div>
      </div>

      <nav className="flex gap-1 overflow-x-auto border-t border-neutral-100 px-4 py-2 md:hidden">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-600">
            {l.label}
          </Link>
        ))}
        <Link href={customerName ? "/orders" : "/login"} className="ml-auto whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-600">
          {customerName ? "My orders" : "Log in"}
        </Link>
      </nav>
    </header>
  );
}

