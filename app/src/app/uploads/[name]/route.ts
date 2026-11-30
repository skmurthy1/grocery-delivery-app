import fs from "node:fs/promises";
import path from "node:path";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { orderItems, orders } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-session";
import { CUSTOMER_COOKIE, readSessionId } from "@/lib/session";
import { UPLOAD_DIR, parseProofName } from "@/lib/uploads";

/**
 * Weight and UPI payment proof photos.
 *
 * They are read from disk on every request instead of being served as static
 * files, because `next start` only knows about files that existed at build
 * time: a receipt photographed after the deploy would otherwise 404 forever.
 *
 * Access matters here. The file name carries a sequential order-line id, so
 * names are guessable, and a payment screenshot is not something to hand to
 * whoever asks for it. The photo opens only for a signed-in admin or for the
 * customer who owns the order it belongs to.
 */
export async function GET(_request: Request, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params;
  const proof = parseProofName(name);
  if (!proof) return new Response("Not found", { status: 404 });

  // requireAdmin rather than the raw cookie: a removed staff account must not
  // keep opening receipts on the strength of a signature that is still valid.
  const admin = await requireAdmin();
  const customerId = admin ? null : await readSessionId(CUSTOMER_COOKIE);
  if (!admin && !customerId) return new Response("Log in to see this photo.", { status: 401 });

  const [line] = await db
    .select({ id: orderItems.id, orderId: orderItems.orderId })
    .from(orderItems)
    .where(eq(orderItems.id, proof.orderItemId))
    .limit(1);
  if (!line) return new Response("Not found", { status: 404 });

  if (customerId) {
    const [mine] = await db
      .select({ id: orders.id })
      .from(orders)
      .where(and(eq(orders.id, line.orderId), eq(orders.customerId, customerId)))
      .limit(1);
    if (!mine) return new Response("This photo belongs to another account.", { status: 403 });
  }

  let bytes: Buffer;
  try {
    bytes = await fs.readFile(path.join(UPLOAD_DIR, name));
  } catch {
    return new Response("Not found", { status: 404 });
  }

  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": proof.contentType,
      "Content-Length": String(bytes.byteLength),
      // a receipt changes never and is per-user: keep it out of shared caches
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
