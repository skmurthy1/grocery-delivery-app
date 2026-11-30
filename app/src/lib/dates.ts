/** Dates are "YYYY-MM-DD" in Indian Standard Time, because prices are set by the mandi day. */

export const todayIST = (): string => istDate(new Date());

export const istDate = (d: Date): string =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);

export const addDays = (date: string, days: number): string => {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export const dayDiff = (from: string, to: string): number =>
  Math.round(
    (new Date(to + "T12:00:00Z").getTime() - new Date(from + "T12:00:00Z").getTime()) / 86400000,
  );

export const prettyDate = (date: string): string =>
  new Date(date + "T12:00:00Z").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
