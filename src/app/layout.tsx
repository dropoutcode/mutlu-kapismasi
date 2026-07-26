import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mutlu Kapışması",
  description: "İki kişilik todo düellosu. Kaybeden Mutlu Döner ısmarlar.",
};

export const viewport: Viewport = {
  themeColor: "#0f0d0c",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
