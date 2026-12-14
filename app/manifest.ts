import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "KOLD+",
    short_name: "KOLD+",
    description: "Dine Garmin-data, samlet ét sted",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F3F6F8",
    theme_color: "#FFFFFF",
    lang: "da",
    icons: [
      { src: "/pwa/192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa/512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa/512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
