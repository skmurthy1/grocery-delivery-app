import type { Metadata } from "next";
import Estimator from "@/components/estimator";
import { getActiveCityId, getFeeSettings, getSettings } from "@/lib/data";
import { getMenusWithRates } from "@/lib/queries";

export const metadata: Metadata = { title: "Event estimator" };

export default async function EstimatorPage() {
  const cityId = await getActiveCityId();
  const [menus, fees, settings] = await Promise.all([getMenusWithRates(cityId), getFeeSettings(), getSettings()]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl font-bold tracking-tight">Estimate the ration list for your event</h1>
      <p className="mt-1 max-w-2xl text-neutral-600">
        Choose a menu and the number of guests. You get a full item list with today&apos;s rates, which you can edit in
        the cart before ordering.
      </p>
      <div className="mt-6">
        <Estimator menus={menus} fees={fees} variationCapPercent={Number(settings.variationCapPercent)} />
      </div>
    </div>
  );
}
