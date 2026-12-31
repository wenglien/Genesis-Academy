import { pageOf } from "./book-outline";

const LAST_PAGE = "taiyi-book-page";

/** 上次讀到書的哪一頁。獨立一個檔案，首頁不必為了這件事先下載整本書。 */
export function rememberedPage() {
  try { return pageOf(localStorage.getItem(LAST_PAGE) ?? ""); } catch { return 0; }
}
export function rememberPage(id: string) {
  try { localStorage.setItem(LAST_PAGE, id); } catch { /* 記不住頁碼不影響閱讀 */ }
}
