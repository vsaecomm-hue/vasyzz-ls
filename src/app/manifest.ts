import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "VASYZZ LS",
    short_name: "VASYZZ LS",
    description: "YOUR LIFE. YOUR DATA. YOUR RULES.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#080a0d",
    theme_color: "#080a0d",
    lang: "es",
    icons: [
      { src: "/icons/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Health", url: "/health" },
      { name: "Gym", url: "/gym" },
      { name: "Suplementos", url: "/health/supplements" },
      { name: "Asistente", url: "/assistant" },
    ],
  };
}
