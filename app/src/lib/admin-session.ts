import { eq } from "drizzle-orm";
import { db } from "@/db";
import { adminUsers } from "@/db/schema";
import { ADMIN_COOKIE, readSessionId } from "@/lib/session";

/** Returns the signed-in admin, or null. Callers redirect to the login page. */
export async function requireAdmin(): Promise<{ id: number; name: string } | null> {
  const id = await readSessionId(ADMIN_COOKIE);
  if (!id) return null;
  const [admin] = await db
    .select({ id: adminUsers.id, name: adminUsers.name })
    .from(adminUsers)
    .where(eq(adminUsers.id, id))
    .limit(1);
  return admin ?? null;
}
