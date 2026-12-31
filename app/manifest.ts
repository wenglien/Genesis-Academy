import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "有點易思",
    short_name: "有點易思",
    description: "互動式易經學習與實占情境練習",
    lang: "zh-Hant",
    start_url: "/",
    display: "standalone",
    background_color: "#16302a",
    theme_color: "#f3efe5",
    icons: [
      { src: "/brand/icon-192.png?v=2", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png?v=2", sizes: "512x512", type: "image/png" },
      { src: "/brand/icon-512.png?v=2", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
