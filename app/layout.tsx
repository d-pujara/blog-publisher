import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Abovewritten",
  description: "Write once. Publish everywhere.",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
