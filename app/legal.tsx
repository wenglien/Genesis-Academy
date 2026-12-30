import type { ReactNode } from "react";
import Link from "next/link";
import { Emblem, Wordmark } from "./brand";

/** 隱私權政策與服務條款共用的版面。不需要 JavaScript 也能閱讀，Google 審查與搜尋引擎才看得到內容。 */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return <main className="legal">
    <Link className="legal-brand" href="/" aria-label="回到有點易思首頁"><Emblem kind="mark" size={34} /><Wordmark /></Link>
    <h1>{title}</h1>
    <p className="legal-date">最後更新：{updated}</p>
    {children}
    <nav aria-label="相關頁面"><Link href="/">回到首頁</Link><Link href="/privacy">隱私權政策</Link><Link href="/terms">服務條款</Link></nav>
  </main>;
}
