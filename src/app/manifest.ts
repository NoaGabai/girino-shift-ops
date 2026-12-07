import type { MetadataRoute } from "next";

// Makes the app installable as an icon on the phone (PWA).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "סיכום משמרת",
    short_name: "משמרת",
    description: "סיכום משמרת, סטטוס בוקר והזמנות מספקים",
    start_url: "/",
    display: "standalone",
    dir: "rtl",
    lang: "he",
    background_color: "#ffffff",
    theme_color: "#b91c1c",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
