import { and, desc, eq, lte } from "drizzle-orm";
import { db } from "@/db";
import { categories, eventMenus, itemPrices, items, menuIngredients } from "@/db/schema";
import { todayIST } from "@/lib/dates";
import { getBoardMap } from "@/lib/data";

export type AdminPriceRow = {
  id: number;
  name: string;
  categoryId: number;
  category: string;
  markupPercent: number;
  unit: string;
  isActive: boolean;
  priceDate: string | null;
  mandiRate: number | null;
  deliveredRate: number | null;
  retailReference: number | null;
};

/** Every item (including ones with no price yet) with its latest rate, for the admin price sheet. */
export async function getAdminPriceBoard(cityId: number): Promise<AdminPriceRow[]> {
  const today = todayIST();
  const base = await db
    .select({
      id: items.id,
      name: items.name,
      categoryId: items.categoryId,
      category: categories.name,
      markupPercent: categories.markupPercent,
      unit: items.unit,
      isActive: items.isActive,
    })
    .from(items)
    .innerJoin(categories, eq(items.categoryId, categories.id))
    .orderBy(categories.sort, items.name);

  const prices = await db
    .select()
    .from(itemPrices)
    .where(and(eq(itemPrices.cityId, cityId), lte(itemPrices.priceDate, today)))
    .orderBy(desc(itemPrices.priceDate));

  const latest = new Map<number, (typeof prices)[number]>();
  for (const p of prices) if (!latest.has(p.itemId)) latest.set(p.itemId, p);

  return base.map((b) => {
    const p = latest.get(b.id);
    return {
      ...b,
      priceDate: p?.priceDate ?? null,
      mandiRate: p?.mandiRate ?? null,
      deliveredRate: p?.deliveredRate ?? null,
      retailReference: p?.retailReference ?? null,
    };
  });
}

export type MenuIngredient = {
  itemId: number;
  name: string;
  unit: string;
  qtyPer100Guests: number;
  rate: number;
  isPerishable: boolean;
  gstRate: number;
};

export type MenuWithRates = {
  id: number;
  name: string;
  description: string;
  ingredients: MenuIngredient[];
};

/** Active menus with each ingredient priced at today's board rate for the city. */
export async function getMenusWithRates(cityId: number): Promise<MenuWithRates[]> {
  const [menus, rows, board] = await Promise.all([
    db.select().from(eventMenus).where(eq(eventMenus.isActive, true)).orderBy(eventMenus.id),
    db
      .select({
        menuId: menuIngredients.menuId,
        itemId: items.id,
        name: items.name,
        unit: items.unit,
        qtyPer100Guests: menuIngredients.qtyPer100Guests,
        isPerishable: items.isPerishable,
        gstRate: items.gstRate,
        sort: categories.sort,
      })
      .from(menuIngredients)
      .innerJoin(items, eq(menuIngredients.itemId, items.id))
      .innerJoin(categories, eq(items.categoryId, categories.id)),
    getBoardMap(cityId),
  ]);

  return menus.map((m) => ({
    id: m.id,
    name: m.name,
    description: m.description,
    ingredients: rows
      .filter((r) => r.menuId === m.id)
      .sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name))
      .map((r) => ({
        itemId: r.itemId,
        name: r.name,
        unit: r.unit,
        qtyPer100Guests: r.qtyPer100Guests,
        rate: board.get(r.itemId)?.rate ?? 0,
        isPerishable: r.isPerishable,
        gstRate: r.gstRate,
      })),
  }));
}
