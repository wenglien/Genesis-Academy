import { flushSync } from "react-dom";

export const isApple = () => typeof document !== "undefined" && Boolean(document.documentElement.dataset.apple);
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 換頁。往裡面走時新頁從右邊推進來，返回時滑出去；同一層之間直接切換，和 iOS 一樣。
 *  Safari 用邊緣手勢返回時自己有動畫，這時 direction 要給 null。 */
export function glide(direction: "push" | "pop" | null, update: () => void, after: () => void) {
  const root = document.documentElement;
  if (!direction || !isApple() || !("startViewTransition" in document) || calm()) {
    update();
    requestAnimationFrame(after);
    return;
  }
  root.dataset.glide = direction;
  const transition = document.startViewTransition(() => { flushSync(update); after(); });
  void transition.finished.finally(() => { delete root.dataset.glide; });
}
