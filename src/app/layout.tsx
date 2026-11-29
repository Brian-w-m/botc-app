import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nightfall — Trouble Brewing",
  description:
    "Play Trouble Brewing together with private roles, automated nights, and votes.",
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
