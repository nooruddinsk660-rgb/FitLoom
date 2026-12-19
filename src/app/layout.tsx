import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import "./globals.css";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";

export const metadata: Metadata = {
  title: { default: "FitLoom — fashion that understands your fit", template: "%s | FitLoom" },
  description: "Multi-brand Indian fashion with a personal fit history you control.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#F3EFE6" };

export default function RootLayout({ children }: { children: ReactNode }) {
  const inAdmin = (headers().get("x-pathname") ?? "").startsWith("/admin"); // the admin workspace has its own chrome
  return (
    <html lang="en-IN">
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:bg-paper focus:px-4 focus:py-2">Skip to content</a>
        {!inAdmin && <Header />}
        <main id="main">{children}</main>
        {!inAdmin && <Footer />}
      </body>
    </html>
  );
}
