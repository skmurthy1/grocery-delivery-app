"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { adminUsers } from "@/db/schema";
import { ADMIN_COOKIE, clearSession, verifyPassword, writeSession } from "@/lib/session";

export type AdminActionResult = { ok: boolean; error?: string };

export async function adminLogin(prev: AdminActionResult, formData: FormData): Promise<AdminActionResult> {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { ok: false, error: "Enter your email and password." };

  const [admin] = await db.select().from(adminUsers).where(eq(adminUsers.email, email)).limit(1);
  if (!admin || !verifyPassword(password, admin.passwordHash)) {
    return { ok: false, error: "Email or password is incorrect." };
  }
  await writeSession(ADMIN_COOKIE, admin.id);
  redirect("/admin");
}

export async function adminLogout(): Promise<void> {
  await clearSession(ADMIN_COOKIE);
  redirect("/admin/login");
}
