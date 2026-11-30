/**
 * Demo data for the MVP: one city, a catalogue with 14 days of price history, three event menus,
 * sample customers and sample orders. Every number here is illustrative.
 *
 *   npm run db:seed           seeds only when the database is empty
 *   npm run db:seed -- --reset wipes and seeds again
 *
 * The passwords below are the local development defaults and are published in
 * this repository, so a production seed has to pass its own:
 *
 *   ADMIN_PASSWORD=... DEMO_PASSWORD=... npm run db:seed
 *
 * Without them the seed stops instead of writing credentials that anyone with
 * the repo could sign in with.
 */
import { count, desc } from "drizzle-orm";
import { db } from "./index";
import * as s from "./schema";
import { billTotals, deliveredRate, lineAmounts } from "@/lib/pricing";
import { hashPassword } from "@/lib/password";
import { addDays, todayIST } from "@/lib/dates";

function seedPassword(name: string, devDefault: string): string {
  const fromEnv = process.env[name]?.trim();
  if (fromEnv) return fromEnv;
  if (process.env.NODE_ENV === "production") {
    console.error(`Refusing to seed a production database: ${name} is not set (the defaults in seed.ts are public).`);
    process.exit(1);
  }
  return devDefault;
}

const DEMO_PASSWORD = seedPassword("DEMO_PASSWORD", "demo1234");
const ADMIN_EMAIL = process.env.ADMIN_EMAIL?.trim() || "admin@mandidirect.in";
const ADMIN_PASSWORD = seedPassword("ADMIN_PASSWORD", "Mandi@2026");

// name, local name, unit, default qty, step, HSN, GST %, perishable, base mandi rate, retail factor (null = no verified reference)
type ItemSeed = [string, string, string, number, number, string, number, boolean, number, number | null];

const kg = (name: string, local: string, hsn: string, gst: number, rate: number, retail: number | null = null, perishable = false): ItemSeed => [
  name, local, "kg", 10, 5, hsn, gst, perishable, rate, retail,
];

const CATALOGUE: { name: string; markup: number; volatility: number; items: ItemSeed[] }[] = [
  {
    name: "Staples",
    markup: 5,
    volatility: 0.004,
    items: [
      kg("Premium Basmati Rice", "बासमती चावल", "1001", 5, 110, 1.15),
      kg("Rice (Sharbati, Common)", "चावल", "1003", 0, 48, 1.15),
      kg("Chakki Atta (Loose)", "चक्की आटा", "1101", 0, 32, 1.12),
      kg("Maida (Loose)", "मैदा", "1101", 0, 30, 1.12),
      kg("Suji (Loose)", "सूजी", "1102", 0, 38, 1.12),
      kg("Besan (Gram Flour)", "बेसन", "1106", 0, 82, 1.12),
      kg("Poha (Flattened Rice)", "पोहा", "1102", 0, 42, 1.12),
      kg("Toor Dal", "तूर दाल", "0713", 0, 130, 1.12),
      kg("Chana Dal", "चने की दाल", "0713", 0, 85, 1.12),
      kg("Moong Dal (Yellow)", "मूंग दाल", "0713", 0, 135, 1.12),
      kg("Urad Dal (White)", "उड़द दाल", "0713", 0, 150, 1.12),
      kg("Rajma", "राजमा", "0713", 0, 120, 1.12),
      kg("Kala Chana", "काला चना", "0713", 0, 78, 1.12),
      kg("Sugar (Loose)", "चीनी", "1701", 5, 43, 1.15),
      kg("Iodised Salt (Loose)", "नमक", "2501", 0, 9, 1.25),
    ],
  },
  {
    name: "Oils & Ghee",
    markup: 6,
    volatility: 0.004,
    items: [
      ["Refined Oil (Soybean)", "रिफाइंड तेल", "litre", 15, 15, "1507", 5, false, 135, 1.08],
      ["Sunflower Oil", "सूरजमुखी तेल", "litre", 15, 15, "1512", 5, false, 140, 1.08],
      ["Groundnut Oil", "मूंगफली तेल", "litre", 5, 5, "1508", 5, false, 190, 1.08],
      ["Mustard Oil (Kachi Ghani)", "सरसों तेल", "litre", 5, 5, "1514", 5, false, 165, 1.08],
      kg("Pure Ghee (Loose)", "शुद्ध घी", "0405", 6, 620, 1.08),
      kg("White Butter (Bulk)", "मक्खन", "0405", 6, 480),
      kg("Vanaspati", "वनस्पति घी", "1516", 5, 128, 1.08),
    ],
  },
  {
    name: "Vegetables",
    markup: 14,
    volatility: 0.06,
    items: [
      kg("Onion", "प्याज", "0703", 0, 28, null, true),
      kg("Potato", "आलू", "0701", 0, 26, null, true),
      kg("Tomato", "टमाटर", "0702", 0, 40, null, true),
      kg("Cauliflower", "गोभी", "0704", 0, 45, null, true),
      kg("Cabbage", "पत्ता गोभी", "0704", 0, 25, null, true),
      kg("Bottle Gourd", "लौकी", "0704", 0, 30, null, true),
      kg("Ridge Gourd (Turai)", "तोरई", "0704", 0, 50, null, true),
      kg("Brinjal", "बैंगन", "0702", 0, 40, null, true),
      kg("Okra (Bhindi)", "भिंडी", "0708", 0, 55, null, true),
      kg("Capsicum", "शिमला मिर्च", "0709", 0, 55, null, true),
      kg("Carrot", "गाजर", "0706", 0, 40, null, true),
      kg("Beans", "बीन्स", "0708", 0, 70, null, true),
      ["Peas (Fresh, Shelled)", "मटर", "kg", 5, 5, "0708", 0, true, 120, null],
      kg("Beetroot", "चुकंदर", "0706", 0, 40, null, true),
      kg("Radish", "मूली", "0706", 0, 25, null, true),
      kg("Cucumber", "खीरा", "0707", 0, 30, null, true),
      ["Sweet Corn", "मक्का", "kg", 5, 5, "0709", 0, true, 60, null],
      ["Coconut (Fresh)", "नारियल", "piece", 10, 10, "0801", 0, true, 35, null],
      ["Lemon", "नींबू", "dozen", 5, 5, "0805", 0, true, 60, null],
      ["Green Chilli", "हरी मिर्च", "kg", 2, 1, "0709", 0, true, 60, null],
      ["Ginger", "अदरक", "kg", 2, 1, "0910", 0, true, 180, null],
      ["Garlic", "लहसुन", "kg", 2, 1, "0703", 0, true, 160, null],
      ["Coriander Leaves", "धनिया पत्ता", "kg", 2, 1, "0708", 0, true, 80, null],
      ["Curry Leaves", "करी पत्ता", "kg", 2, 1, "0709", 0, true, 60, null],
      ["Mint Leaves", "पुदीना", "kg", 1, 1, "0709", 0, true, 70, null],
    ],
  },
  {
    name: "Fruits",
    markup: 14,
    volatility: 0.05,
    items: [
      ["Banana (Robusta)", "केला", "dozen", 5, 5, "0803", 0, true, 50, null],
      kg("Apple (Shimla)", "सेब", "0808", 0, 160, null, true),
      kg("Orange (Nagpur)", "संतरा", "0805", 0, 70, null, true),
      kg("Sweet Lime (Mosambi)", "मौसंबी", "0805", 0, 60, null, true),
      kg("Pomegranate", "अनार", "0810", 0, 140, null, true),
      kg("Grapes", "अंगूर", "0806", 0, 120, null, true),
      kg("Papaya", "पपीता", "0807", 0, 40, null, true),
      kg("Guava", "अमरूद", "0804", 0, 50, null, true),
      ["Watermelon", "तरबूज", "piece", 2, 1, "0807", 0, true, 80, null],
      ["Pineapple", "अनानास", "piece", 2, 1, "0804", 0, true, 60, null],
    ],
  },
  {
    name: "Dairy & Eggs",
    markup: 9,
    volatility: 0.01,
    items: [
      ["Milk (Toned, 500 ml Pouches)", "टोंड दूध", "litre", 20, 20, "0401", 5, true, 44, 1.1],
      ["Milk (Full Cream)", "फुल क्रीम दूध", "litre", 10, 10, "0401", 5, true, 66, 1.1],
      kg("Curd (Bulk Dahi)", "दही", "0403", 0, 70, null, true),
      kg("Fresh Paneer (Bulk)", "पनीर", "0403", 0, 310, null, true),
      ["Khoya (Mawa)", "खोया", "kg", 2, 2, "0403", 6, true, 420, null],
      ["Eggs (Farm, White)", "अंडे", "dozen", 10, 10, "0407", 0, true, 72, null],
    ],
  },
  {
    name: "Meat & Fish",
    markup: 10,
    volatility: 0.02,
    items: [
      kg("Broiler Chicken (Dressed)", "चिकन", "0207", 0, 240, null, true),
      kg("Rohu Fish (Dressed)", "रोहू मछली", "0302", 0, 260, null, true),
    ],
  },
  {
    name: "Spices & Masala",
    markup: 8,
    volatility: 0.008,
    items: [
      ["Red Chilli Powder", "लाल मिर्च पाउडर", "kg", 1, 0.5, "0904", 5, false, 190, 1.1],
      ["Turmeric Powder", "हल्दी पाउडर", "kg", 1, 0.5, "0910", 5, false, 160, 1.1],
      ["Coriander Powder", "धनिया पाउडर", "kg", 1, 0.5, "0909", 5, false, 130, 1.1],
      ["Cumin Seeds (Jeera)", "जीरा", "kg", 1, 0.5, "0909", 5, false, 280, 1.1],
      ["Mustard Seeds (Rai)", "राई", "kg", 1, 0.5, "1207", 5, false, 120, null],
      ["Garam Masala", "गरम मसाला", "kg", 1, 0.5, "0910", 5, false, 320, null],
      ["Black Pepper", "काली मिर्च", "kg", 1, 0.5, "0904", 5, false, 650, null],
      ["Cardamom (Green)", "इलायची", "kg", 0.5, 0.25, "0908", 5, false, 3500, null],
      ["Cloves (Laung)", "लौंग", "kg", 1, 0.5, "0907", 5, false, 900, null],
      ["Cinnamon (Dalchini)", "दालचीनी", "kg", 1, 0.5, "0906", 5, false, 400, null],
      kg("Dry Coconut (Kopra)", "सूखा नारियल", "0801", 5, 180, null, true),
      kg("Tamarind (Seedless)", "इमली", "0813", 5, 180, null),
      kg("Kasuri Methi", "कसूरी मेथी", "1211", 5, 260, null),
      ["Tea (CTC Leaf)", "चाय पत्ती", "kg", 1, 0.5, "0902", 5, false, 260, 1.15],
    ],
  },
  {
    name: "Packaged & Dry Fruits",
    markup: 10,
    volatility: 0.003,
    items: [
      ["Tomato Ketchup (1 kg Pouch)", "टोमाटो केचप", "piece", 5, 5, "2103", 12, false, 95, 1.18],
      ["Soy Sauce (1 L)", "सोय सॉस", "piece", 2, 1, "2103", 12, false, 190, null],
      ["Vinegar (1 L)", "सिरका", "piece", 2, 1, "2209", 12, false, 140, null],
      ["Corn Flour (500 g)", "कॉर्न फ्लोर", "piece", 5, 5, "1102", 5, false, 48, 1.2],
      ["Bread (400 g)", "ब्रेड", "piece", 10, 10, "1905", 5, true, 28, 1.15],
      kg("Cashew Whole (W320)", "काजू", "0908", 6, 880, null),
      kg("Almonds", "बादाम", "0802", 6, 780, null),
      kg("Raisins (Kishmish)", "किशमिश", "0806", 6, 240, null),
      kg("Poppy Seeds (Khus Khus)", "खसखस", "1207", 5, 540, null),
      kg("Charcoal", "कोयला", "4402", 5, 45, null),
    ],
  },
  {
    name: "Disposables & Kitchen Supplies",
    markup: 12,
    volatility: 0.002,
    items: [
      ["Areca Leaf Plates (25 pc)", "पत्तल प्लेट", "piece", 5, 5, "4823", 12, false, 95, null],
      ["Paper Napkins (100 pc)", "नैपकिन", "piece", 5, 5, "4802", 12, false, 55, null],
      ["Disposable Glasses (100 pc)", "डिस्पोज़ेबल गिलास", "piece", 5, 5, "3923", 12, false, 80, null],
      ["Aluminium Foil (Food Service Roll)", "एल्युमिनियम फॉइल", "piece", 1, 1, "7607", 18, false, 650, null],
      ["Cling Film Roll", "क्लिंग फिल्म", "piece", 1, 1, "3920", 18, false, 310, null],
      ["Garbage Bags (50 pc)", "कूड़ा बैग", "piece", 2, 1, "3923", 12, false, 220, null],
      ["Kitchen Towel Roll (2 Ply)", "किचन टॉवल", "piece", 2, 1, "4803", 12, false, 140, null],
    ],
  },
];

/** Quantities per 100 guests. These are rough starting estimates, shown as estimates in the app. */
const DISPOSABLES: [string, number][] = [
  ["Areca Leaf Plates (25 pc)", 4.4],
  ["Paper Napkins (100 pc)", 1.2],
  ["Disposable Glasses (100 pc)", 0.5],
  ["Aluminium Foil (Food Service Roll)", 2],
  ["Garbage Bags (50 pc)", 4],
];

const COMMON_SPICES: [string, number][] = [
  ["Iodised Salt (Loose)", 2],
  ["Red Chilli Powder", 1.2],
  ["Turmeric Powder", 0.8],
  ["Coriander Powder", 1.2],
  ["Cumin Seeds (Jeera)", 0.6],
  ["Garam Masala", 0.6],
];

const MENUS: { name: string; description: string; ingredients: [string, number][] }[] = [
  {
    name: "Veg Lunch (Wedding)",
    description: "Rice meal with sambar, three poriyals, kootu, curd, pickle, payasam and coffee.",
    ingredients: [
      ["Premium Basmati Rice", 12],
      ["Toor Dal", 4],
      ["Chakki Atta (Loose)", 15],
      ["Refined Oil (Soybean)", 8],
      ["Pure Ghee (Loose)", 3],
      ["Onion", 14],
      ["Tomato", 14],
      ["Potato", 10],
      ["Carrot", 6],
      ["Beans", 6],
      ["Peas (Fresh, Shelled)", 4],
      ["Capsicum", 4],
      ["Green Chilli", 1],
      ["Ginger", 0.8],
      ["Garlic", 0.8],
      ["Coriander Leaves", 2],
      ["Curry Leaves", 1],
      ["Coconut (Fresh)", 15],
      ["Curd (Bulk Dahi)", 15],
      ["Fresh Paneer (Bulk)", 8],
      ["Lemon", 15],
      ["Sugar (Loose)", 5],
      ["Cashew Whole (W320)", 1],
      ["Raisins (Kishmish)", 0.8],
      ["Tea (CTC Leaf)", 1],
      ["Milk (Toned, 500 ml Pouches)", 8],
      ["Banana (Robusta)", 100],
      ...DISPOSABLES,
      ...COMMON_SPICES,
    ],
  },
  {
    name: "Veg Dinner (Reception)",
    description: "Roti basket, two paneer and vegetable gravies, dal, pulao, raita, sweet and fruit.",
    ingredients: [
      ["Premium Basmati Rice", 6],
      ["Chakki Atta (Loose)", 28],
      ["Maida (Loose)", 4],
      ["Suji (Loose)", 3],
      ["Besan (Gram Flour)", 3],
      ["Toor Dal", 3],
      ["Refined Oil (Soybean)", 9],
      ["Pure Ghee (Loose)", 4],
      ["Onion", 15],
      ["Tomato", 12],
      ["Potato", 12],
      ["Cauliflower", 8],
      ["Cabbage", 5],
      ["Capsicum", 5],
      ["Peas (Fresh, Shelled)", 5],
      ["Fresh Paneer (Bulk)", 12],
      ["Curd (Bulk Dahi)", 12],
      ["Khoya (Mawa)", 3],
      ["Milk (Full Cream)", 10],
      ["Dry Coconut (Kopra)", 2],
      ["Cashew Whole (W320)", 1.5],
      ["Raisins (Kishmish)", 1],
      ["Poppy Seeds (Khus Khus)", 0.3],
      ["Kasuri Methi", 0.3],
      ["Green Chilli", 1],
      ["Ginger", 0.8],
      ["Garlic", 0.8],
      ["Coriander Leaves", 2],
      ["Sugar (Loose)", 6],
      ["Tea (CTC Leaf)", 1],
      ["Banana (Robusta)", 100],
      ["Apple (Shimla)", 10],
      ...DISPOSABLES,
      ...COMMON_SPICES,
    ],
  },
  {
    name: "Non-Veg Dinner (Reception)",
    description: "Chicken curry, fish fry, egg masala, roti, pulao, raita, salad, sweet and fruit.",
    ingredients: [
      ["Broiler Chicken (Dressed)", 25],
      ["Rohu Fish (Dressed)", 10],
      ["Eggs (Farm, White)", 25],
      ["Premium Basmati Rice", 8],
      ["Chakki Atta (Loose)", 22],
      ["Maida (Loose)", 3],
      ["Toor Dal", 3],
      ["Refined Oil (Soybean)", 10],
      ["Pure Ghee (Loose)", 4],
      ["Onion", 18],
      ["Tomato", 18],
      ["Potato", 15],
      ["Capsicum", 5],
      ["Curd (Bulk Dahi)", 15],
      ["Lemon", 20],
      ["Khoya (Mawa)", 3],
      ["Cashew Whole (W320)", 1.5],
      ["Soy Sauce (1 L)", 1],
      ["Vinegar (1 L)", 1],
      ["Tomato Ketchup (1 kg Pouch)", 2],
      ["Green Chilli", 1.5],
      ["Ginger", 1],
      ["Garlic", 1.5],
      ["Coriander Leaves", 2],
      ["Black Pepper", 0.2],
      ["Cardamom (Green)", 0.2],
      ["Cloves (Laung)", 0.1],
      ["Cinnamon (Dalchini)", 0.1],
      ["Kasuri Methi", 0.3],
      ["Sugar (Loose)", 6],
      ["Tea (CTC Leaf)", 1],
      ["Banana (Robusta)", 100],
      ["Apple (Shimla)", 10],
      ...DISPOSABLES,
      ...COMMON_SPICES,
    ],
  },
];

/** Deterministic random generator so repeated resets give the same demo data. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

async function reset() {
  const tables = [
    s.payments,
    s.orderItems,
    s.orders,
    s.menuIngredients,
    s.eventMenus,
    s.customers,
    s.adminUsers,
    s.itemPrices,
    s.items,
    s.categories,
    s.cities,
    s.settings,
  ];
  for (const table of tables) await db.delete(table);
}

async function main() {
  const [existing] = await db.select({ n: count() }).from(s.items);
  const resetRequested = process.argv.includes("--reset");
  if (existing && existing.n > 0 && !resetRequested) {
    console.log(`Database already has ${existing.n} items. Nothing changed.`);
    console.log("Run with --reset to wipe and reseed the demo data.");
    return;
  }
  if (resetRequested) await reset();

  const today = todayIST();
  const rnd = mulberry32(20261124);
  const now = new Date();

  const [city] = await db
    .insert(s.cities)
    .values({ name: "Demo City", state: "Maharashtra", tier: 2 })
    .returning();
  if (!city) throw new Error("city insert failed");

  const itemIdByName = new Map<string, number>();
  const gstByItem = new Map<string, number>();
  const latestByItem = new Map<string, { mandiRate: number; deliveredRate: number; unit: string }>();
  let retailItems = 0;

  for (const [ci, group] of CATALOGUE.entries()) {
    const [category] = await db
      .insert(s.categories)
      .values({ name: group.name, markupPercent: group.markup, sort: ci + 1 })
      .returning();
    if (!category) throw new Error("category insert failed");
    for (const it of group.items) {
      const [name, nameLocal, unit, defaultQty, stepQty, hsn, gst, perishable, base, retailFactor] = it;
      const [item] = await db
        .insert(s.items)
        .values({
          categoryId: category.id,
          name,
          nameLocal,
          unit,
          defaultQty,
          stepQty,
          hsnCode: hsn,
          gstRate: gst,
          isPerishable: perishable,
        })
        .returning();
      if (!item) throw new Error("item insert failed");
      itemIdByName.set(name, item.id);
      gstByItem.set(name, gst);

      let drift = 1;
      for (let back = 13; back >= 0; back--) {
        const date = addDays(today, -back);
        drift = Math.min(1.3, Math.max(0.75, drift * (1 + (rnd() - 0.5) * 2 * group.volatility)));
        const mandiRate = round2(base * drift);
        await db.insert(s.itemPrices).values({
          itemId: item.id,
          cityId: city.id,
          priceDate: date,
          mandiRate,
          deliveredRate: deliveredRate(mandiRate, group.markup),
          retailReference: retailFactor ? round2(mandiRate * retailFactor) : null,
          retailSource: retailFactor ? "Local retail quote (demo sample)" : null,
          updatedAt: now,
        });
      }
      latestByItem.set(name, { mandiRate: round2(base * drift), deliveredRate: deliveredRate(round2(base * drift), group.markup), unit });
      if (retailFactor) retailItems += 1;
    }
  }

  for (const menu of MENUS) {
    const [row] = await db
      .insert(s.eventMenus)
      .values({ name: menu.name, description: menu.description })
      .returning();
    if (!row) throw new Error("menu insert failed");
    for (const [name, qty] of menu.ingredients) {
      const itemId = itemIdByName.get(name);
      if (!itemId) throw new Error(`Menu "${menu.name}" uses unknown item "${name}"`);
      await db.insert(s.menuIngredients).values({ menuId: row.id, itemId, qtyPer100Guests: qty });
    }
  }

  await db.insert(s.settings).values([
    { key: "businessName", value: "Mandi Direct" },
    { key: "serviceFeePercent", value: "6" },
    { key: "deliveryFlatFee", value: "1500" },
    { key: "deliveryFreeAbove", value: "50000" },
    { key: "feeGstPercent", value: "18" },
    { key: "variationCapPercent", value: "10" },
    { key: "upiId", value: "mandidirect@upi" },
  ]);

  const passwordHash = hashPassword(DEMO_PASSWORD);
  const people = [
    { name: "Sri Balaji Caterers", phone: "9876500011", type: "caterer", advancePercent: 30, creditLimit: 200000 },
    { name: "Meena Sharma", phone: "9876500012", type: "family", advancePercent: 50, creditLimit: 0 },
    { name: "Sunshine Boys Hostel", phone: "9876500013", type: "institution", advancePercent: 100, creditLimit: 0 },
    { name: "Chef Ramesh Iyer", phone: "9876500014", type: "cook", advancePercent: 50, creditLimit: 25000 },
  ];
  const customerByName = new Map<string, number>();
  for (const p of people) {
    const [c] = await db
      .insert(s.customers)
      .values({ ...p, cityId: city.id, passwordHash, createdAt: now })
      .returning();
    if (c) customerByName.set(p.name, c.id);
  }

  await db.insert(s.adminUsers).values({
    email: ADMIN_EMAIL,
    name: "Admin",
    passwordHash: hashPassword(ADMIN_PASSWORD),
  });

  const feeSettings = {
    serviceFeePercent: 6,
    deliveryFlatFee: 1500,
    deliveryFreeAbove: 50000,
    feeGstPercent: 18,
  };

  const vegLunch500: [string, number][] = MENUS[0].ingredients.map(([n, q]) => [n, q * 5]);
  const weeklyHostel: [string, number][] = [
    ["Rice (Sharbati, Common)", 150],
    ["Chakki Atta (Loose)", 150],
    ["Toor Dal", 40],
    ["Refined Oil (Soybean)", 45],
    ["Onion", 80],
    ["Potato", 70],
    ["Tomato", 50],
    ["Iodised Salt (Loose)", 10],
    ["Sugar (Loose)", 20],
    ["Turmeric Powder", 2],
  ];
  const familyDinner: [string, number][] = [
    ["Premium Basmati Rice", 20],
    ["Chakki Atta (Loose)", 60],
    ["Refined Oil (Soybean)", 20],
    ["Pure Ghee (Loose)", 8],
    ["Onion", 30],
    ["Tomato", 25],
    ["Potato", 25],
    ["Fresh Paneer (Bulk)", 25],
    ["Curd (Bulk Dahi)", 30],
    ["Sugar (Loose)", 12],
    ["Cashew Whole (W320)", 2],
    ["Banana (Robusta)", 100],
    ["Areca Leaf Plates (25 pc)", 4.4],
  ];
  const cookTrial: [string, number][] = [
    ["Broiler Chicken (Dressed)", 60],
    ["Premium Basmati Rice", 25],
    ["Refined Oil (Soybean)", 12],
    ["Onion", 35],
    ["Tomato", 30],
    ["Eggs (Farm, White)", 30],
    ["Garam Masala", 1],
  ];

  const samples: {
    who: string;
    status: s.OrderStatus;
    createdDaysAgo: number;
    eventInDays: number;
    slot: string;
    address: string;
    lines: [string, number][];
    paidFraction: number;
    reference: string;
  }[] = [
    { who: "Sri Balaji Caterers", status: "delivered", createdDaysAgo: 9, eventInDays: -4, slot: "04:00 - 07:00", address: "Kalyana Mandapam, Main Road", lines: vegLunch500, paidFraction: 1, reference: "UPI 4471 2202" },
    { who: "Sunshine Boys Hostel", status: "delivered", createdDaysAgo: 8, eventInDays: -6, slot: "06:00 - 08:00", address: "Sunshine Hostel, 12th Cross", lines: weeklyHostel, paidFraction: 1, reference: "NEFT HDFC 0092" },
    { who: "Sri Balaji Caterers", status: "cancelled", createdDaysAgo: 5, eventInDays: 6, slot: "04:00 - 07:00", address: "Community Hall, Station Road", lines: MENUS[1].ingredients.map(([n, q]) => [n, q * 3]), paidFraction: 0, reference: "" },
    { who: "Meena Sharma", status: "advance_paid", createdDaysAgo: 3, eventInDays: 3, slot: "05:00 - 07:00", address: "House 47, Lake View Colony", lines: familyDinner, paidFraction: 0.5, reference: "UPI 8810 3345" },
    { who: "Sunshine Boys Hostel", status: "out_for_delivery", createdDaysAgo: 1, eventInDays: 0, slot: "06:00 - 08:00", address: "Sunshine Hostel, 12th Cross", lines: weeklyHostel, paidFraction: 1, reference: "UPI 5520 9917" },
    { who: "Chef Ramesh Iyer", status: "placed", createdDaysAgo: 0, eventInDays: 2, slot: "04:00 - 07:00", address: "Farmhouse, Ring Road", lines: cookTrial, paidFraction: 0, reference: "" },
  ];

  for (const [i, o] of samples.entries()) {
    const customerId = customerByName.get(o.who);
    if (!customerId) throw new Error(`unknown customer ${o.who}`);
    const created = new Date(now.getTime() - o.createdDaysAgo * 86400000 - (10 - i) * 3600000);
    const stamp = o.createdDaysAgo === 0 ? today : addDays(today, -o.createdDaysAgo);
    const lines = o.lines.map(([name, qty]) => {
      const price = latestByItem.get(name);
      if (!price) throw new Error(`no price for ${name}`);
      return { name, qty, unit: price.unit, mandiRate: price.mandiRate, deliveredRate: price.deliveredRate, gstRate: gstByItem.get(name) ?? 0 };
    });
    const totals = billTotals(lines, feeSettings);
    const [order] = await db
      .insert(s.orders)
      .values({
        orderNo: `MD${stamp.replaceAll("-", "")}-${String(i + 1).padStart(3, "0")}`,
        customerId,
        cityId: city.id,
        eventDate: addDays(today, o.eventInDays),
        deliverySlot: o.slot,
        address: o.address,
        status: o.status,
        subtotal: totals.subtotal,
        cgst: totals.cgst,
        sgst: totals.sgst,
        serviceFee: totals.serviceFee,
        deliveryFee: totals.deliveryFee,
        feeGst: totals.feeGst,
        total: totals.total,
        amountPaid: round2(totals.total * o.paidFraction),
        createdAt: created,
      })
      .returning();
    if (!order) throw new Error("order insert failed");
    for (const l of lines) {
      await db.insert(s.orderItems).values({
        orderId: order.id,
        itemId: itemIdByName.get(l.name) ?? 0,
        name: l.name,
        unit: l.unit,
        qty: l.qty,
        mandiRate: l.mandiRate,
        deliveredRate: l.deliveredRate,
        gstRate: l.gstRate,
        lineTotal: lineAmounts(l).total,
      });
    }
    if (o.paidFraction > 0) {
      await db.insert(s.payments).values({
        orderId: order.id,
        amount: round2(totals.total * o.paidFraction),
        method: o.reference.startsWith("NEFT") ? "bank" : "upi",
        reference: o.reference,
        status: "confirmed",
        paidAt: created,
        createdAt: created,
      });
    }
  }

  const [lastOrder] = await db.select().from(s.orders).orderBy(desc(s.orders.id)).limit(1);
  console.log("Seed complete.");
  console.log(`  ${itemIdByName.size} items, ${retailItems} with a retail reference, 14 days of prices`);
  console.log(`  ${MENUS.length} menus, ${people.length} customers, ${samples.length} orders`);
  console.log(`  last seeded order: ${lastOrder?.orderNo}`);
  console.log("  customer login: any seeded phone number, password " + DEMO_PASSWORD);
  console.log(`  admin login: ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
