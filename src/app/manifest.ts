import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Snaapy — Personal Life Organizer",
    short_name: "Snaapy",
    description:
      "Personal Life Organizer untuk tracking belajar, keuangan harian, dan planner harian/mingguan.",
    start_url: "/",
    display: "standalone",
    background_color: "#1C1410",
    theme_color: "#D97706",
    orientation: "portrait",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
