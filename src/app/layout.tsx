import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nightfall — Clocktower Companion",
  description:
    "Play Trouble Brewing or Bad Moon Rising with private roles, automated nights, and votes.",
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
