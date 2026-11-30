import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const cities = sqliteTable("cities", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  state: text("state").notNull(),
  tier: integer("tier").notNull().default(2),
});

export const categories = sqliteTable("categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  markupPercent: real("markup_percent").notNull().default(8),
  sort: integer("sort").notNull().default(0),
});

export const items = sqliteTable("items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  categoryId: integer("category_id")
    .notNull()
    .references(() => categories.id),
  name: text("name").notNull(),
  nameLocal: text("name_local"),
  unit: text("unit").notNull(), // kg | litre | dozen | piece
  defaultQty: real("default_qty").notNull().default(10),
  stepQty: real("step_qty").notNull().default(5),
  hsnCode: text("hsn_code").notNull().default(""),
  gstRate: real("gst_rate").notNull().default(0),
  isPerishable: integer("is_perishable", { mode: "boolean" }).notNull().default(false),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
});

export const itemPrices = sqliteTable(
  "item_prices",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    itemId: integer("item_id")
      .notNull()
      .references(() => items.id),
    cityId: integer("city_id")
      .notNull()
      .references(() => cities.id),
    priceDate: text("price_date").notNull(), // YYYY-MM-DD
    mandiRate: real("mandi_rate").notNull(),
    deliveredRate: real("delivered_rate").notNull(),
    retailReference: real("retail_reference"),
    retailSource: text("retail_source"),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (t) => [uniqueIndex("item_prices_day").on(t.itemId, t.cityId, t.priceDate)],
);

export const eventMenus = sqliteTable("event_menus", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
});

export const menuIngredients = sqliteTable("menu_ingredients", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  menuId: integer("menu_id")
    .notNull()
    .references(() => eventMenus.id),
  itemId: integer("item_id")
    .notNull()
    .references(() => items.id),
  qtyPer100Guests: real("qty_per_100_guests").notNull(),
});

export const customers = sqliteTable("customers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  phone: text("phone").notNull().unique(),
  email: text("email"),
  passwordHash: text("password_hash").notNull(),
  type: text("type").notNull().default("family"), // caterer | family | institution | cook
  cityId: integer("city_id")
    .notNull()
    .references(() => cities.id),
  creditLimit: real("credit_limit").notNull().default(0),
  advancePercent: real("advance_percent").notNull().default(50),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const orders = sqliteTable(
  "orders",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    orderNo: text("order_no").notNull().unique(),
    customerId: integer("customer_id")
      .notNull()
      .references(() => customers.id),
    cityId: integer("city_id")
      .notNull()
      .references(() => cities.id),
    eventDate: text("event_date").notNull(),
    deliverySlot: text("delivery_slot").notNull(),
    address: text("address").notNull(),
    notes: text("notes").notNull().default(""),
    status: text("status").notNull().default("placed"),
    subtotal: real("subtotal").notNull().default(0),
    cgst: real("cgst").notNull().default(0),
    sgst: real("sgst").notNull().default(0),
    serviceFee: real("service_fee").notNull().default(0),
    deliveryFee: real("delivery_fee").notNull().default(0),
    feeGst: real("fee_gst").notNull().default(0),
    total: real("total").notNull().default(0),
    amountPaid: real("amount_paid").notNull().default(0),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (t) => [index("orders_customer_idx").on(t.customerId), index("orders_status_idx").on(t.status)],
);

export const orderItems = sqliteTable("order_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id),
  itemId: integer("item_id")
    .notNull()
    .references(() => items.id),
  name: text("name").notNull(),
  unit: text("unit").notNull(),
  qty: real("qty").notNull(),
  mandiRate: real("mandi_rate").notNull(),
  deliveredRate: real("delivered_rate").notNull(),
  gstRate: real("gst_rate").notNull(),
  lineTotal: real("line_total").notNull(),
  weightProof: text("weight_proof").notNull().default("[]"), // JSON array of image paths
});

export const payments = sqliteTable("payments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id),
  amount: real("amount").notNull(),
  method: text("method").notNull().default("upi"), // upi | cash | bank
  reference: text("reference").notNull().default(""),
  status: text("status").notNull().default("pending"), // pending | confirmed
  paidAt: integer("paid_at", { mode: "timestamp" }),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const adminUsers = sqliteTable("admin_users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
});

export type OrderStatus =
  | "placed"
  | "advance_paid"
  | "procured"
  | "out_for_delivery"
  | "delivered"
  | "cancelled";

export const ORDER_FLOW: OrderStatus[] = [
  "placed",
  "advance_paid",
  "procured",
  "out_for_delivery",
  "delivered",
];

export type SettingKey =
  | "serviceFeePercent"
  | "deliveryFlatFee"
  | "deliveryFreeAbove"
  | "feeGstPercent"
  | "variationCapPercent"
  | "upiId"
  | "businessName";

export const SETTING_DEFAULTS: Record<SettingKey, string> = {
  serviceFeePercent: "6",
  deliveryFlatFee: "1500",
  deliveryFreeAbove: "50000",
  feeGstPercent: "18",
  variationCapPercent: "10",
  upiId: "mandidirect@upi",
  businessName: "Mandi Direct",
};
