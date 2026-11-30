import { desc, eq, inArray, lte, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { db } from "@/db";
import {
  categories,
  cities,
  customers,
  items,
  itemPrices,
  orderItems,
  orders,
  payments,
  SETTING_DEFAULTS,
  settings,
  type SettingKey,
} from "@/db/schema";
import type { FeeSettings } from "@/lib/pricing";
import { todayIST } from "@/lib/dates";
import { CITY_COOKIE, readSessionId } from "@/lib/session";

export async function getSettings(): Promise<Record<SettingKey, string>> {
  const rows = await db.select().from(settings);
  const out = { ...SETTING_DEFAULTS };
  for (const row of rows) out[row.key as SettingKey] = row.value;
  return out;
}

export async function getFeeSettings(): Promise<FeeSettings> {
  const s = await getSettings();
  return {
    serviceFeePercent: Number(s.serviceFeePercent) || 0,
    deliveryFlatFee: Number(s.deliveryFlatFee) || 0,
    deliveryFreeAbove: Number(s.deliveryFreeAbove) || 0,
    feeGstPercent: Number(s.feeGstPercent) || 0,
  };
}

export async function getCities() {
  return db.select().from(cities).orderBy(cities.id);
}

/** The city the visitor is browsing. Stored in a cookie, falls back to the first city. */
export async function getActiveCityId(): Promise<number> {
  const all = await getCities();
  const chosen = Number((await cookies()).get(CITY_COOKIE)?.value);
  return all.some((c) => c.id === chosen) ? chosen : (all[0]?.id ?? 0);
}

export type City = Awaited<ReturnType<typeof getCities>>[number];

export type BoardItem = {
  id: number;
  name: string;
  nameLocal: string | null;
  unit: string;
  defaultQty: number;
  stepQty: number;
  categoryId: number;
  category: string;
  markupPercent: number;
  gstRate: number;
  hsnCode: string;
  isPerishable: boolean;
  priceDate: string;
  mandiRate: number;
  rate: number;
  retailReference: number | null;
  retailSource: string | null;
  history: { date: string; mandiRate: number; rate: number }[];
};

/** Every active item with its latest rate for the city (never a future rate) and recent history. */
export async function getPriceBoard(cityId: number, historyDays = 7): Promise<BoardItem[]> {
  const today = todayIST();
  const base = await db
    .select({
      id: items.id,
      name: items.name,
      nameLocal: items.nameLocal,
      unit: items.unit,
      defaultQty: items.defaultQty,
      stepQty: items.stepQty,
      categoryId: items.categoryId,
      category: categories.name,
      markupPercent: categories.markupPercent,
      gstRate: items.gstRate,
      hsnCode: items.hsnCode,
      isPerishable: items.isPerishable,
    })
    .from(items)
    .innerJoin(categories, eq(items.categoryId, categories.id))
    .where(sql`${items.isActive} = 1`)
    .orderBy(categories.sort, categories.id, items.name);

  const from = new Date(Date.now() - historyDays * 86400000).toISOString().slice(0, 10);
  const prices = await db
    .select()
    .from(itemPrices)
    .where(
      sql`${itemPrices.cityId} = ${cityId} and ${itemPrices.priceDate} <= ${today} and ${itemPrices.priceDate} >= ${from}`,
    );

  const historyByItem = new Map<number, { date: string; mandiRate: number; rate: number; retailReference: number | null; retailSource: string | null }[]>();
  for (const p of prices) {
    const list = historyByItem.get(p.itemId) ?? [];
    list.push({ date: p.priceDate, mandiRate: p.mandiRate, rate: p.deliveredRate, retailReference: p.retailReference, retailSource: p.retailSource });
    historyByItem.set(p.itemId, list);
  }

  return base.flatMap((b) => {
    const history = (historyByItem.get(b.id) ?? []).sort((a, c) => a.date.localeCompare(c.date));
    const latest = history[history.length - 1];
    if (!latest) return [];
    return [
      {
        ...b,
        priceDate: latest.date,
        mandiRate: latest.mandiRate,
        rate: latest.rate,
        retailReference: latest.retailReference,
        retailSource: latest.retailSource,
        history: history.map(({ date, mandiRate, rate }) => ({ date, mandiRate, rate })),
      },
    ];
  });
}

export async function getBoardMap(cityId: number): Promise<Map<number, BoardItem>> {
  const board = await getPriceBoard(cityId, 1);
  return new Map(board.map((b) => [b.id, b]));
}

export async function getCurrentCustomer() {
  const id = await readSessionId("md_session");
  if (!id) return null;
  const [row] = await db.select().from(customers).where(eq(customers.id, id)).limit(1);
  return row ?? null;
}

export type OrderWithLines = typeof orders.$inferSelect & {
  items: (typeof orderItems.$inferSelect & { proof: string[] })[];
  payments: typeof payments.$inferSelect[];
  customerName: string;
  customerPhone: string;
  customerAdvancePercent: number;
};

export async function getOrder(orderId: number): Promise<OrderWithLines | null> {
  const [order] = await db
    .select({
      order: orders,
      customerName: customers.name,
      customerPhone: customers.phone,
      customerAdvancePercent: customers.advancePercent,
    })
    .from(orders)
    .innerJoin(customers, eq(orders.customerId, customers.id))
    .where(eq(orders.id, orderId))
    .limit(1);
  if (!order) return null;
  const [lines, pays] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, orderId)).orderBy(orderItems.id),
    db.select().from(payments).where(eq(payments.orderId, orderId)).orderBy(payments.id),
  ]);
  return {
    ...order.order,
    items: lines.map((l) => ({ ...l, proof: safeParse(l.weightProof) })),
    payments: pays,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    customerAdvancePercent: order.customerAdvancePercent,
  };
}

export async function listOrders(options: { customerId?: number; ids?: number[] } = {}) {
  const where = options.customerId
    ? eq(orders.customerId, options.customerId)
    : options.ids
      ? inArray(orders.id, options.ids)
      : undefined;
  const rows = await db
    .select({
      order: orders,
      customerName: customers.name,
      customerPhone: customers.phone,
      customerAdvancePercent: customers.advancePercent,
    })
    .from(orders)
    .innerJoin(customers, eq(orders.customerId, customers.id))
    .where(where)
    .orderBy(desc(orders.id));
  const [lines, pays] = await Promise.all([
    db.select().from(orderItems),
    db.select().from(payments).where(lte(payments.status, "confirmed")),
  ]);
  return rows.map((r) => ({
    ...r.order,
    items: lines.filter((l) => l.orderId === r.order.id).map((l) => ({ ...l, proof: safeParse(l.weightProof) })),
    payments: pays.filter((p) => p.orderId === r.order.id),
    customerName: r.customerName,
    customerPhone: r.customerPhone,
    customerAdvancePercent: r.customerAdvancePercent,
  }));
}

function safeParse(json: string): string[] {
  try {
    const v: unknown = JSON.parse(json);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}
