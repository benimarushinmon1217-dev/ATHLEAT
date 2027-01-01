import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "ATHLEAT",
    short_name: "ATHLEAT",
    description: "Track your nutrition, workouts, and progress.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F2F7FF",
    theme_color: "#F2F7FF",
    icons: [
      { src: "/athleat-icon-192.png?v=2", sizes: "192x192", type: "image/png" },
      { src: "/athleat-icon-512.png?v=2", sizes: "512x512", type: "image/png" },
    ],
  };
}
