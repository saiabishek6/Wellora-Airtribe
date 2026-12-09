import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Wellora",
    short_name: "Wellora",
    description: "Your Health, Rebalanced. Small steps. Lasting change.",
    start_url: "/app/today",
    scope: "/",
    display: "standalone",
    background_color: "#F7F3EC",
    theme_color: "#1F4D3A",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Log a meal", url: "/app/log?tab=meal" },
      { name: "Add water", url: "/app/log?tab=water" },
    ],
  };
}
