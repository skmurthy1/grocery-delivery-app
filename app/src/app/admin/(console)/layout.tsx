import Link from "next/link";
import { redirect } from "next/navigation";
import { adminLogout } from "@/app/actions/admin-auth";
import AdminNav from "@/components/admin-nav";
import { requireAdmin } from "@/lib/admin-session";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  if (!admin) redirect("/admin/login");

  return (
    <div className="min-h-screen bg-neutral-100 lg:grid lg:grid-cols-[230px_1fr]">
      <aside className="border-b border-neutral-200 bg-white px-4 py-5 lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r">
        <p className="text-lg font-extrabold tracking-tight">Mandi Direct</p>
        <p className="text-xs text-neutral-500">Admin, signed in as {admin.name}</p>
        <AdminNav />
        <div className="mt-6 flex flex-col gap-2 border-t border-neutral-200 pt-4 text-sm lg:absolute lg:bottom-5 lg:left-4 lg:right-4">
          <Link href="/" className="font-medium text-neutral-600 hover:text-neutral-900">
            View the site
          </Link>
          <form action={adminLogout}>
            <button type="submit" className="text-left font-medium text-red-600 hover:text-red-700">
              Log out
            </button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
