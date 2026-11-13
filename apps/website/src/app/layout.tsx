import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import "./product-refinements.css";
import { Navigation } from "@/components/navigation";
import { Footer } from "@/components/footer";
import { MotionProvider } from "@/components/motion-provider";
import { FinancialProvider } from "@/components/financial-context";
import { site } from "@/content/product";
const origin = process.env.NEXT_PUBLIC_SITE_URL || site.origin;
const plex = localFont({
  src: [
    { path: "./fonts/plex-400.woff2", weight: "400" },
    { path: "./fonts/plex-500.woff2", weight: "500" },
    { path: "./fonts/plex-600.woff2", weight: "600" },
  ],
  variable: "--font-manrope",
  display: "swap",
});
export const metadata: Metadata = {
  metadataBase: origin ? new URL(origin) : undefined,
  title: {
    default: "MYRITH — Wisdom in every number.",
    template: "%s — MYRITH",
  },
  description: site.description,
  openGraph: {
    title: "MYRITH — Wisdom in every number.",
    description: site.description,
    type: "website",
    siteName: "MYRITH",
  },
  twitter: { card: "summary_large_image" },
  ...(origin ? { alternates: { canonical: "/" } } : {}),
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={plex.variable}>
      <body id="top">
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <MotionProvider>
          <FinancialProvider>
            <Navigation />
            <main id="main">{children}</main>
            <Footer />
          </FinancialProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
