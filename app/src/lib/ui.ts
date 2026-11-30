export const btn =
  "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50";
export const btnPrimary = `${btn} bg-emerald-700 text-white hover:bg-emerald-800`;
export const btnGhost = `${btn} border border-neutral-300 bg-white text-neutral-800 hover:border-neutral-500`;
export const btnSoft = `${btn} bg-emerald-50 text-emerald-800 hover:bg-emerald-100`;
export const btnDanger = `${btn} bg-red-600 text-white hover:bg-red-700`;
export const btnSm = "px-3 py-1.5 text-xs";

export const input =
  "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";
export const label = "mb-1 block text-xs font-semibold uppercase tracking-wide text-neutral-600";

export const card = "rounded-2xl border border-neutral-200 bg-white";
export const th =
  "px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide text-neutral-500 whitespace-nowrap";
export const td = "px-3 py-2.5 text-sm align-middle";

export const STATUS_LABEL: Record<string, string> = {
  placed: "Placed",
  advance_paid: "Advance received",
  procured: "Purchased at mandi",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const STATUS_STYLE: Record<string, string> = {
  placed: "bg-neutral-100 text-neutral-700",
  advance_paid: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
  procured: "bg-sky-50 text-sky-800 ring-1 ring-sky-200",
  out_for_delivery: "bg-violet-50 text-violet-800 ring-1 ring-violet-200",
  delivered: "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200",
  cancelled: "bg-red-50 text-red-700 ring-1 ring-red-200",
};

export const DELIVERY_SLOTS = ["04:00 - 07:00", "05:00 - 07:00", "06:00 - 08:00", "07:00 - 09:00"];

export const CUSTOMER_TYPES: Record<string, string> = {
  caterer: "Caterer",
  family: "Family",
  institution: "Institution",
  cook: "Cook",
};
