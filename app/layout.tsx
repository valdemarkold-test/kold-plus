import type { Metadata, Viewport } from "next";
import "./globals.css";
import { RegisterSW } from "@/components/RegisterSW";

export const metadata: Metadata = {
  title: { default: "KOLD+", template: "%s · KOLD+" },
  description: "Dine Garmin-data, samlet ét sted",
  robots: { index: false, follow: false },
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/pwa/192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/pwa/180.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: { capable: true, title: "KOLD+", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { themeColor: "#FFFFFF", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="da">
      <body>
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}
