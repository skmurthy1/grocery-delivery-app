/** Money is stored in rupees and rounded to 2 decimals at every boundary. */

export const r2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

export const inr = (n: number): string =>
  "Rs " +
  n.toLocaleString("en-IN", {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  });

/** Wholesale rate -> the rate the customer pays, before the order-level service fee. */
export const deliveredRate = (mandiRate: number, markupPercent: number): number =>
  r2(mandiRate * (1 + markupPercent / 100));

export type LineInput = { qty: number; deliveredRate: number; gstRate: number };

export function lineAmounts(line: LineInput) {
  const taxable = r2(line.qty * line.deliveredRate);
  const gst = r2((taxable * line.gstRate) / 100);
  return { taxable, gst, total: r2(taxable + gst) };
}

export type FeeSettings = {
  serviceFeePercent: number;
  deliveryFlatFee: number;
  deliveryFreeAbove: number;
  feeGstPercent: number;
};

/** One function computes every bill: cart preview, estimator and the saved order all use it. */
export function billTotals(lines: LineInput[], fees: FeeSettings) {
  let subtotal = 0;
  let gst = 0;
  for (const line of lines) {
    const a = lineAmounts(line);
    subtotal = r2(subtotal + a.taxable);
    gst = r2(gst + a.gst);
  }
  const serviceFee = r2((subtotal * fees.serviceFeePercent) / 100);
  const deliveryFee = subtotal >= fees.deliveryFreeAbove ? 0 : fees.deliveryFlatFee;
  const feeGst = r2(((serviceFee + deliveryFee) * fees.feeGstPercent) / 100);
  const total = r2(subtotal + gst + serviceFee + deliveryFee + feeGst);
  return {
    subtotal,
    gst,
    cgst: r2(gst / 2),
    sgst: r2(gst / 2),
    serviceFee,
    deliveryFee,
    feeGst,
    total,
  };
}

export const UNIT_LABEL: Record<string, string> = {
  kg: "kg",
  litre: "L",
  dozen: "dozen",
  piece: "pc",
};

export const fmtQty = (qty: number, unit: string): string => {
  const q = Number.isInteger(qty) ? String(qty) : qty.toFixed(2).replace(/\.?0+$/, "");
  return `${q} ${UNIT_LABEL[unit] ?? unit}`;
};
