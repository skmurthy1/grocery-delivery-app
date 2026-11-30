import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Mandi Direct: wholesale rations delivered to your venue",
    template: "%s | Mandi Direct",
  },
  description:
    "Bulk groceries and event rations for caterers and family functions at wholesale market rates, with the mandi rate, our fee and delivery shown separately.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-neutral-50 text-neutral-900 antialiased">{children}</body>
    </html>
  );
}
