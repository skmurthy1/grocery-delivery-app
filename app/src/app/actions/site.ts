"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { customers, orderItems, orders, payments } from "@/db/schema";
import { DELIVERY_SLOTS } from "@/lib/ui";
import { todayIST } from "@/lib/dates";
import { getActiveCityId, getBoardMap, getFeeSettings } from "@/lib/data";
import { nextOrderNo } from "@/lib/order-no";
import { billTotals, lineAmounts, r2 } from "@/lib/pricing";
import {
  CITY_COOKIE,
  CUSTOMER_COOKIE,
  clearSession,
  readSessionId,
  verifyPassword,
  writeSession,
} from "@/lib/session";

export type ActionResult = { ok: boolean; error?: string; orderId?: number };

export async function setCity(cityId: number): Promise<void> {
  const store = await cookies();
  store.set(CITY_COOKIE, String(cityId), { path: "/", maxAge: 60 * 60 * 24 * 365 });
}

export async function login(prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const phone = String(formData.get("phone") ?? "")
    .replace(/\D/g, "")
    .slice(-10);
  const password = String(formData.get("password") ?? "");
  if (phone.length !== 10 || !password) {
    return { ok: false, error: "Enter your 10-digit phone number and password." };
  }

  const [customer] = await db.select().from(customers).where(eq(customers.phone, phone)).limit(1);
  if (!customer || !verifyPassword(password, customer.passwordHash)) {
    return { ok: false, error: "Phone number or password is incorrect." };
  }
  await writeSession(CUSTOMER_COOKIE, customer.id);

  const next = String(formData.get("next") ?? "/");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}

export async function logout(): Promise<void> {
  await clearSession(CUSTOMER_COOKIE);
  redirect("/");
}

export type PlaceOrderInput = {
  items: { itemId: number; qty: number }[];
  eventDate: string;
  deliverySlot: string;
  address: string;
  notes: string;
};

/** The server re-prices every line from today's board, so the browser never decides the bill. */
export async function placeOrder(input: PlaceOrderInput): Promise<ActionResult> {
  const customerId = await readSessionId(CUSTOMER_COOKIE);
  if (!customerId) return { ok: false, error: "Please log in to place an order." };

  const clean = input.items.filter((l) => Number.isFinite(l.qty) && l.qty > 0 && Number.isInteger(l.itemId));
  if (clean.length === 0) return { ok: false, error: "Your cart is empty." };
  if (clean.length > 200) return { ok: false, error: "Too many lines in one order. Please split the order." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.eventDate) || input.eventDate < todayIST()) {
    return { ok: false, error: "Choose an event date that is today or later." };
  }
  if (!DELIVERY_SLOTS.includes(input.deliverySlot)) return { ok: false, error: "Choose a delivery slot." };
  if (input.address.trim().length < 8) return { ok: false, error: "Enter the full delivery address." };

  const cityId = await getActiveCityId();
  const [board, fees] = await Promise.all([getBoardMap(cityId), getFeeSettings()]);

  const lines: { itemId: number; name: string; unit: string; qty: number; mandiRate: number; deliveredRate: number; gstRate: number }[] =
    [];
  for (const l of clean) {
    const b = board.get(l.itemId);
    if (!b) return { ok: false, error: "An item in your cart has no price for today. Remove it and try again." };
    lines.push({
      itemId: l.itemId,
      name: b.name,
      unit: b.unit,
      qty: Math.min(r2(l.qty), 100000),
      mandiRate: b.mandiRate,
      deliveredRate: b.rate,
      gstRate: b.gstRate,
    });
  }
  const totals = billTotals(lines, fees);

  const orderId = db.transaction((tx) => {
    // taken inside the transaction, so two checkouts on the same day cannot both claim -003
    const orderNo = nextOrderNo();
    const order = tx
      .insert(orders)
      .values({
        orderNo,
        customerId,
        cityId,
        eventDate: input.eventDate,
        deliverySlot: input.deliverySlot,
        address: input.address.trim().slice(0, 500),
        notes: input.notes.trim().slice(0, 1000),
        status: "placed",
        subtotal: totals.subtotal,
        cgst: totals.cgst,
        sgst: totals.sgst,
        serviceFee: totals.serviceFee,
        deliveryFee: totals.deliveryFee,
        feeGst: totals.feeGst,
        total: totals.total,
        amountPaid: 0,
        createdAt: new Date(),
      })
      .returning({ id: orders.id })
      .get();
    if (!order) throw new Error("Order was not saved");

    tx.insert(orderItems)
      .values(
        lines.map((line) => ({
          orderId: order.id,
          itemId: line.itemId,
          name: line.name,
          unit: line.unit,
          qty: line.qty,
          mandiRate: line.mandiRate,
          deliveredRate: line.deliveredRate,
          gstRate: line.gstRate,
          lineTotal: lineAmounts(line).total,
          weightProof: "[]",
        })),
      )
      .run();
    return order.id;
  });

  revalidatePath("/orders");
  return { ok: true, orderId };
}

/** The customer reports a UPI payment. It stays pending until the admin confirms it. */
export async function claimPayment(orderId: number, amount: number, reference: string): Promise<ActionResult> {
  const customerId = await readSessionId(CUSTOMER_COOKIE);
  if (!customerId) return { ok: false, error: "Please log in." };

  const [order] = await db
    .select({ customerId: orders.customerId, total: orders.total, amountPaid: orders.amountPaid, status: orders.status })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);
  if (!order || order.customerId !== customerId) return { ok: false, error: "Order not found." };
  if (order.status === "cancelled") return { ok: false, error: "This order is cancelled." };

  const due = r2(order.total - order.amountPaid);
  const amt = r2(amount);
  if (!Number.isFinite(amt) || amt < 1) return { ok: false, error: "Enter a valid amount." };
  if (amt > due + 0.01) {
    return { ok: false, error: `The amount is more than the Rs ${due.toLocaleString("en-IN")} still due.` };
  }

  await db.insert(payments).values({
    orderId,
    amount: amt,
    method: "upi",
    reference: reference.trim().slice(0, 60),
    status: "pending",
    createdAt: new Date(),
  });
  revalidatePath(`/orders/${orderId}`);
  return { ok: true };
}
