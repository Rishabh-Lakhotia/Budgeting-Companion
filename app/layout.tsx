import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Finance Companion",
  description: "Agentic personal finance companion",
  manifest: "/manifest.webmanifest",
  themeColor: "#0f172a",
};

export default function RootLayout({ children }: Readonly<{children: React.ReactNode}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
