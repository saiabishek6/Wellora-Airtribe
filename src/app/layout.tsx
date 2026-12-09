import type { Metadata, Viewport } from "next";
import { Lora, Poppins } from "next/font/google";
import "./globals.css";

const lora = Lora({ variable: "--font-lora", subsets: ["latin"], weight: ["500", "600", "700"] });
const poppins = Poppins({ variable: "--font-poppins", subsets: ["latin"], weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: { default: "Wellora · Your Health, Rebalanced.", template: "%s · Wellora" },
  description:
    "Wellora turns your watch, glucose sensor and daily logs into rings, bars and curves you can read at a glance, with a plan shaped around PCOS, diabetes, blood pressure and more.",
  applicationName: "Wellora",
  appleWebApp: { capable: true, title: "Wellora", statusBarStyle: "default" },
  icons: { icon: "/icon.svg", apple: "/apple-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#F7F3EC",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${lora.variable} ${poppins.variable} antialiased`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
