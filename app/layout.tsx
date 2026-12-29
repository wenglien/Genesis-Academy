import type { Metadata, Viewport } from "next";
import "./fonts.css";
import "./globals.css";
import "./practice.css";
import "./visuals.css";
import "./refine.css";
import "./native.css";
import "./book.css";

const title = "太易學堂｜互動式易經八卦學習";
const description = "從陰陽、八卦到六十四卦與實占情境，以互動卦盤和問答循序學習易經。";

// 分享圖的網域由 Next.js 依 Vercel 的正式網址補上，首頁因此可以靜態輸出。
export const metadata: Metadata = {
  title,
  description,
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg", apple: "/icon-180.png" },
  appleWebApp: { capable: true, title: "太易學堂", statusBarStyle: "default" },
  openGraph: { title, description, type: "website", images: [{ url: "/og.png", width: 1792, height: 935, alt: "太易學堂—從一陰一陽，讀懂天地之理" }] },
  twitter: { card: "summary_large_image", title, description, images: ["/og.png"] },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#f3efe5" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-Hant"><body>{children}</body></html>;
}
