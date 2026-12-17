import type { Metadata } from "next";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";

// Self-hosted at build time by next/font: no request to Google from users' browsers.
const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "ExpoSphere Admin", template: "%s · ExpoSphere Admin" },
  description: "ExpoSphere administration application.",
  // Staff only: never indexed (also sent as X-Robots-Tag, see next.config.ts).
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${manrope.variable} ${inter.variable} h-full`}>
      <body className="min-h-full flex flex-col bg-white text-midnight">{children}</body>
    </html>
  );
}
