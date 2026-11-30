import { like, sql } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { todayIST } from "@/lib/dates";

/**
 * Order numbers look like MD20261130-003: the date in IST, then a sequence for that date.
 *
 * The sequence is one above the highest number already used that day, not a count of rows.
 * A count repeats itself the moment a day already holds a bigger number (the seed data puts
 * MD20261130-006 on the same day as a live order numbered -002) or an order is cancelled and
 * removed. `order_no` is unique, so the next customer would hit the constraint in the middle
 * of checkout and the order would not be saved at all.
 *
 * It stays synchronous so `placeOrder` can take the number inside the same transaction as the
 * insert: better-sqlite3 runs one process with one writer, so nothing can slip between the
 * read and the write.
 */
export function nextOrderNo(): string {
  const stamp = todayIST().replaceAll("-", "");
  const prefix = `MD${stamp}-`;
  const row = db
    .select({
      n: sql<number>`coalesce(max(cast(substr(${orders.orderNo}, ${prefix.length + 1}) as integer)), 0)`,
    })
    .from(orders)
    .where(like(orders.orderNo, `${prefix}%`))
    .get();
  return `${prefix}${String((row?.n ?? 0) + 1).padStart(3, "0")}`;
}
