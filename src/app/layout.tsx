import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Trademarkia Collab Sheet",
  description: "Realtime collaborative spreadsheet assignment"
};

export default function RootLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
