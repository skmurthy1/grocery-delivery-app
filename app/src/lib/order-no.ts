import { like, sql } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { todayIST } from "@/lib/dates";

/** Order numbers look like MD241126-003: date in IST, then a sequence for that date. */
export async function nextOrderNo(): Promise<string> {
  const stamp = todayIST().replaceAll("-", "");
  const prefix = `MD${stamp}-`;
  const [row] = await db
    .select({ n: sql<number>`count(*)` })
    .from(orders)
    .where(like(orders.orderNo, `${prefix}%`));
  return `${prefix}${String((row?.n ?? 0) + 1).padStart(3, "0")}`;
}
