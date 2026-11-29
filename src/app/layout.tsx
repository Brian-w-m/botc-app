import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nightfall — Trouble Brewing companion",
  description:
    "A private phone companion for in-person Trouble Brewing games.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
