import type { Metadata } from "next";
import SettingsForm from "@/components/admin-settings";
import { getSettings } from "@/lib/data";

export const metadata: Metadata = { title: "Settings" };

export default async function AdminSettingsPage() {
  const settings = await getSettings();

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
      <p className="mt-1 text-sm text-neutral-600">Fees, payment details and the fresh-item variation cap.</p>
      <div className="mt-4">
        <SettingsForm initial={settings} />
      </div>
    </div>
  );
}
