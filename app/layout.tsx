import type { Metadata, Viewport } from "next";
import { Fraunces, Schibsted_Grotesk } from "next/font/google";
import { PwaRegister } from "@/components/pwa";
import { Shell } from "@/components/shell";
import { ThemeSync } from "@/components/theme-sync";
import { withBase } from "@/lib/base-path";
import { themeBootScript } from "@/lib/theme";
import "./globals.css";

const sans = Schibsted_Grotesk({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const display = Fraunces({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Maestro", template: "%s · Maestro" },
  description: "Fangst, vær og redskap for MAESTRO, Hammerfest.",
  applicationName: "Maestro",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Maestro",
  },
  icons: {
    icon: [
      { url: withBase("/icon-192.png"), sizes: "192x192", type: "image/png" },
      { url: withBase("/icon-512.png"), sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: withBase("/apple-touch-icon.png"), sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#070B10",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="nb"
      className={`${sans.variable} ${display.variable} dark h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full">
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
        <ThemeSync />
        <Shell>{children}</Shell>
        <PwaRegister />
      </body>
    </html>
  );
}
