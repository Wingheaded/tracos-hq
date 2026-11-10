import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Fontes da marca, copiadas de D:\Paulo\traçosInterioresDesignSystem\fonts.
const figtree = localFont({
  src: "./fonts/Figtree-VariableFont_wght.ttf",
  variable: "--font-figtree",
  weight: "300 900",
  display: "swap",
});

const aboreto = localFont({
  src: "./fonts/Aboreto-Regular.ttf",
  variable: "--font-aboreto",
  weight: "400",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Traços HQ",
  description: "Espaço interno da Traços Interiores",
};

export const viewport: Viewport = {
  themeColor: "#d6bfb2",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-PT" className={`${figtree.variable} ${aboreto.variable} h-full`}>
      <body className="min-h-full antialiased">{children}</body>
    </html>
  );
}
