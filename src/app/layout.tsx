import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SquawkMonitor",
  description:
    "A dark-mode aviation dashboard for tracking live squawk codes, emergency traffic, and outbound flight links.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-[#020617] text-slate-100">{children}</body>
    </html>
  );
}
