"use server";

import { revalidatePath } from "next/cache";
import fs from "node:fs/promises";
import path from "node:path";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  categories,
  customers,
  itemPrices,
  items,
  orderItems,
  orders,
  ORDER_FLOW,
  payments,
  settings,
  type OrderStatus,
  type SettingKey,
} from "@/db/schema";
import { requireAdmin } from "@/lib/admin-session";
import { UPLOAD_DIR } from "@/lib/uploads";
import { hashPassword } from "@/lib/password";
import { deliveredRate, r2 } from "@/lib/pricing";

export type SaveResult = { ok: boolean; error?: string; saved?: number };

const guarded = async (): Promise<SaveResult | null> =>
  (await requireAdmin()) ? null : { ok: false, error: "Your session has expired. Log in again." };

const isValidDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);

/** Upserts one mandi day for a city. The delivered rate is always derived from the category markup. */
export async function savePrices(input: {
  cityId: number;
  date: string;
  rows: { itemId: number; mandiRate: number; retailReference: number | null }[];
}): Promise<SaveResult> {
  const denied = await guarded();
  if (denied) return denied;
  if (!isValidDate(input.date)) return { ok: false, error: "Invalid date." };

  const allItems = await db
    .select({ id: items.id, markup: categories.markupPercent })
    .from(items)
    .innerJoin(categories, eq(items.categoryId, categories.id));
  const markupByItem = new Map(allItems.map((i) => [i.id, i.markup]));

  const rows = input.rows
    .map((r) => ({ itemId: Number(r.itemId), mandiRate: r2(Number(r.mandiRate)), retailReference: r.retailReference }))
    .filter(
      (r) =>
        markupByItem.has(r.itemId) && Number.isFinite(r.mandiRate) && r.mandiRate > 0 && r.mandiRate < 1000000,
    );
  if (rows.length === 0) return { ok: false, error: "Enter at least one valid rate." };

  const existing = await db
    .select({ itemId: itemPrices.itemId, retailSource: itemPrices.retailSource })
    .from(itemPrices)
    .where(
      and(
        eq(itemPrices.cityId, input.cityId),
        eq(itemPrices.priceDate, input.date),
        inArray(itemPrices.itemId, rows.map((r) => r.itemId)),
      ),
    );
  const sourceByItem = new Map(existing.map((e) => [e.itemId, e.retailSource]));

  const now = new Date();
  for (const row of rows) {
    const retail = row.retailReference && row.retailReference > 0 ? r2(row.retailReference) : null;
    const values = {
      mandiRate: row.mandiRate,
      deliveredRate: deliveredRate(row.mandiRate, markupByItem.get(row.itemId) ?? 0),
      retailReference: retail,
      retailSource: retail ? (sourceByItem.get(row.itemId) ?? "Retail quote (admin entry)") : null,
      updatedAt: now,
    };
    await db
      .insert(itemPrices)
      .values({ itemId: row.itemId, cityId: input.cityId, priceDate: input.date, ...values })
      .onConflictDoUpdate({
        target: [itemPrices.itemId, itemPrices.cityId, itemPrices.priceDate],
        set: values,
      });
  }
  revalidatePath("/", "layout");
  return { ok: true, saved: rows.length };
}

export async function updateOrderStatus(orderId: number, status: OrderStatus): Promise<SaveResult> {
  const denied = await guarded();
  if (denied) return denied;
  if (!ORDER_FLOW.includes(status) && status !== "cancelled") return { ok: false, error: "Unknown status." };

  const [order] = await db.select({ status: orders.status }).from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!order) return { ok: false, error: "Order not found." };
  if (order.status === "delivered" && status !== "delivered") {
    return { ok: false, error: "A delivered order cannot move back." };
  }
  await db.update(orders).set({ status }).where(eq(orders.id, orderId));
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Recomputes the paid amount from confirmed payments and advances a new order once its advance is covered. */
async function syncOrderPaid(orderId: number): Promise<void> {
  const [order] = await db
    .select({ total: orders.total, status: orders.status, advancePercent: customers.advancePercent })
    .from(orders)
    .innerJoin(customers, eq(orders.customerId, customers.id))
    .where(eq(orders.id, orderId))
    .limit(1);
  if (!order) return;

  const confirmed = await db
    .select({ amount: payments.amount })
    .from(payments)
    .where(eq(payments.orderId, orderId));
  const amountPaid = r2(confirmed.reduce((sum, p) => sum + p.amount, 0));
  const advanceDue = r2((order.total * order.advancePercent) / 100);
  const status =
    order.status === "placed" && amountPaid + 0.01 >= Math.min(advanceDue, order.total) ? "advance_paid" : order.status;
  await db.update(orders).set({ amountPaid, status }).where(eq(orders.id, orderId));
}

export async function recordPayment(input: {
  orderId: number;
  amount: number;
  method: string;
  reference: string;
}): Promise<SaveResult> {
  const denied = await guarded();
  if (denied) return denied;
  const amount = r2(Number(input.amount));
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, error: "Enter a valid amount." };
  if (!["upi", "cash", "bank"].includes(input.method)) return { ok: false, error: "Choose a payment method." };
  const [order] = await db.select({ id: orders.id }).from(orders).where(eq(orders.id, input.orderId)).limit(1);
  if (!order) return { ok: false, error: "Order not found." };

  await db.insert(payments).values({
    orderId: input.orderId,
    amount,
    method: input.method,
    reference: input.reference.trim().slice(0, 60),
    status: "confirmed",
    paidAt: new Date(),
    createdAt: new Date(),
  });
  await syncOrderPaid(input.orderId);
  revalidatePath("/", "layout");
  return { ok: true };
}

/** A payment the customer reported stays pending until the admin confirms or rejects it. */
export async function setPaymentStatus(paymentId: number, status: "confirmed" | "rejected"): Promise<SaveResult> {
  const denied = await guarded();
  if (denied) return denied;
  const [payment] = await db.select().from(payments).where(eq(payments.id, paymentId)).limit(1);
  if (!payment) return { ok: false, error: "Payment not found." };
  if (payment.status === "confirmed") return { ok: false, error: "This payment is already confirmed." };

  if (status === "confirmed") {
    await db.update(payments).set({ status, paidAt: new Date() }).where(eq(payments.id, paymentId));
  } else {
    await db.delete(payments).where(eq(payments.id, paymentId));
  }
  await syncOrderPaid(payment.orderId);
  revalidatePath("/", "layout");
  return { ok: true };
}

const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function uploadWeightProof(orderItemId: number, formData: FormData): Promise<SaveResult> {
  const denied = await guarded();
  if (denied) return denied;
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choose a photo to upload." };
  if (file.size > 8 * 1024 * 1024) return { ok: false, error: "The photo must be smaller than 8 MB." };
  const ext = IMAGE_TYPES[file.type];
  if (!ext) return { ok: false, error: "Upload a JPG, PNG or WebP image." };

  const [line] = await db.select().from(orderItems).where(eq(orderItems.id, orderItemId)).limit(1);
  if (!line) return { ok: false, error: "Order line not found." };

  const name = `proof-${orderItemId}-${Date.now()}.${ext}`;
  const dir = UPLOAD_DIR;
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));

  let proof: string[] = [];
  try {
    const parsed: unknown = JSON.parse(line.weightProof);
    if (Array.isArray(parsed)) proof = parsed.filter((p): p is string => typeof p === "string");
  } catch {
    proof = [];
  }
  proof.push(`/uploads/${name}`);
  await db.update(orderItems).set({ weightProof: JSON.stringify(proof) }).where(eq(orderItems.id, orderItemId));

  revalidatePath("/", "layout");
  return { ok: true };
}

const NUMERIC_SETTINGS: SettingKey[] = [
  "serviceFeePercent",
  "deliveryFlatFee",
  "deliveryFreeAbove",
  "feeGstPercent",
  "variationCapPercent",
];

export async function saveSettings(values: Record<string, string>): Promise<SaveResult> {
  const denied = await guarded();
  if (denied) return denied;
  for (const key of NUMERIC_SETTINGS) {
    const n = Number(values[key]);
    if (!Number.isFinite(n) || n < 0 || n > 1000000) return { ok: false, error: `Check the value for ${key}.` };
    values[key] = String(n);
  }
  if (!String(values.businessName ?? "").trim()) return { ok: false, error: "Business name cannot be empty." };
  if (!/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(String(values.upiId ?? "").trim())) {
    return { ok: false, error: "Enter a valid UPI ID such as name@bank." };
  }

  for (const key of ["businessName", "upiId", ...NUMERIC_SETTINGS] as SettingKey[]) {
    const value = String(values[key] ?? "").trim();
    await db
      .insert(settings)
      .values({ key, value })
      .onConflictDoUpdate({ target: settings.key, set: { value } });
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export type ItemInput = {
  id?: number;
  categoryId: number;
  name: string;
  nameLocal: string;
  unit: string;
  defaultQty: number;
  stepQty: number;
  hsnCode: string;
  gstRate: number;
  isPerishable: boolean;
  isActive: boolean;
};

export async function saveItem(input: ItemInput): Promise<SaveResult> {
  const denied = await guarded();
  if (denied) return denied;
  const name = input.name.trim();
  if (name.length < 2) return { ok: false, error: "Item name is required." };
  if (!["kg", "litre", "dozen", "piece"].includes(input.unit)) return { ok: false, error: "Choose a unit." };
  const defaultQty = Number(input.defaultQty);
  const stepQty = Number(input.stepQty);
  const gstRate = Number(input.gstRate);
  if (!(defaultQty > 0) || !(stepQty > 0) || !Number.isFinite(gstRate) || gstRate < 0 || gstRate > 100) {
    return { ok: false, error: "Check quantity, step and GST rate." };
  }
  const values = {
    categoryId: input.categoryId,
    name,
    nameLocal: input.nameLocal.trim() || null,
    unit: input.unit,
    defaultQty,
    stepQty,
    hsnCode: input.hsnCode.trim(),
    gstRate,
    isPerishable: input.isPerishable,
    isActive: input.isActive,
  };
  if (input.id) {
    const [row] = await db.select({ id: items.id }).from(items).where(eq(items.id, input.id)).limit(1);
    if (!row) return { ok: false, error: "Item not found." };
    await db.update(items).set(values).where(eq(items.id, input.id));
  } else {
    await db.insert(items).values(values);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveCategoryMarkups(rows: { id: number; markupPercent: number }[]): Promise<SaveResult> {
  const denied = await guarded();
  if (denied) return denied;
  for (const row of rows) {
    const pct = Number(row.markupPercent);
    if (!Number.isFinite(pct) || pct < 0 || pct > 500) {
      return { ok: false, error: "Markup must be between 0 and 500 percent." };
    }
  }
  for (const row of rows) {
    await db.update(categories).set({ markupPercent: Number(row.markupPercent) }).where(eq(categories.id, row.id));
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export type CustomerInput = {
  id?: number;
  name: string;
  phone: string;
  type: string;
  cityId: number;
  advancePercent: number;
  creditLimit: number;
  password: string;
};

export async function saveCustomer(input: CustomerInput): Promise<SaveResult> {
  const denied = await guarded();
  if (denied) return denied;
  const phone = input.phone.replace(/\D/g, "").slice(-10);
  const name = input.name.trim();
  if (phone.length !== 10) return { ok: false, error: "Enter a 10-digit phone number." };
  if (name.length < 2) return { ok: false, error: "Customer name is required." };
  if (!["caterer", "family", "institution", "cook"].includes(input.type)) {
    return { ok: false, error: "Choose a customer type." };
  }
  const advancePercent = Number(input.advancePercent);
  const creditLimit = Number(input.creditLimit);
  if (!(advancePercent >= 0 && advancePercent <= 100) || !Number.isFinite(creditLimit) || creditLimit < 0) {
    return { ok: false, error: "Advance must be 0 to 100 percent and credit limit cannot be negative." };
  }
  const settingPassword = input.password.length > 0;
  if (settingPassword && input.password.length < 6) return { ok: false, error: "Password must be at least 6 characters." };
  if (!input.id && !settingPassword) return { ok: false, error: "Set a password of at least 6 characters for the new customer." };

  const values = { name, phone, type: input.type, cityId: input.cityId, advancePercent, creditLimit };
  if (input.id) {
    const [row] = await db.select({ id: customers.id }).from(customers).where(eq(customers.id, input.id)).limit(1);
    if (!row) return { ok: false, error: "Customer not found." };
    const [dup] = await db.select({ id: customers.id }).from(customers).where(eq(customers.phone, phone)).limit(1);
    if (dup && dup.id !== input.id) return { ok: false, error: "Another customer already uses this phone number." };
    await db
      .update(customers)
      .set(settingPassword ? { ...values, passwordHash: hashPassword(input.password) } : values)
      .where(eq(customers.id, input.id));
  } else {
    const [dup] = await db.select({ id: customers.id }).from(customers).where(eq(customers.phone, phone)).limit(1);
    if (dup) return { ok: false, error: "A customer already uses this phone number." };
    await db.insert(customers).values({ ...values, passwordHash: hashPassword(input.password), createdAt: new Date() });
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
