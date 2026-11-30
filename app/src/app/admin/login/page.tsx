import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import AdminLoginForm from "@/components/admin-login-form";
import { requireAdmin } from "@/lib/admin-session";

export const metadata: Metadata = { title: "Admin log in" };

export default async function AdminLoginPage() {
  if (await requireAdmin()) redirect("/admin");

  return (
    <div className="mx-auto max-w-md px-4 py-20">
      <h1 className="text-3xl font-bold tracking-tight">Admin log in</h1>
      <AdminLoginForm />
      <p className="mt-4 text-center text-sm">
        <Link href="/" className="font-medium text-neutral-600 hover:text-neutral-900">
          Back to the site
        </Link>
      </p>
    </div>
  );
}
