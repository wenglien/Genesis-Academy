import { useCallback, useEffect, useRef } from "react";
import { isApple } from "./apple";

/** 從底部升起的卡片頁：按住上緣，或捲到頂再往下拉，就能把它收起來。回傳要掛上的 ref 與帶動畫的關閉函式。 */
export function useSheet(open: boolean, onClose: () => void) {
  const sheet = useRef<HTMLElement>(null);
  const slide = useCallback((from: number, away: boolean) => {
    const element = sheet.current;
    if (!element || !isApple() || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { if (element) element.style.transform = ""; if (away) onClose(); return; }
    const to = away ? element.offsetHeight + 40 : 0;
    element.style.transform = "";
    const motion = element.animate([{ transform: `translateY(${from}px)` }, { transform: `translateY(${to}px)` }], { duration: away ? 260 : 380, easing: away ? "cubic-bezier(.3,0,.8,.6)" : "cubic-bezier(.2,.9,.25,1)", fill: away ? "forwards" : "none" });
    if (away) motion.onfinish = () => { onClose(); motion.cancel(); };
  }, [onClose]);

  useEffect(() => {
    const element = sheet.current;
    if (!open || !element || !isApple()) return;
    let from = 0, moved = 0, dragging = false, ready = false, last = { y: 0, at: 0 }, speed = 0;
    const start = (event: TouchEvent) => {
      from = event.touches[0].clientY;
      last = { y: from, at: event.timeStamp };
      moved = speed = 0;
      dragging = false;
      ready = event.touches.length === 1 && (element.scrollTop <= 0 || Boolean((event.target as Element).closest(".mobile-modal-actions")));
    };
    const move = (event: TouchEvent) => {
      const { clientY } = event.touches[0];
      moved = clientY - from;
      if (!dragging && moved < 0) ready = false;
      if (!ready || !event.cancelable) return;
      event.preventDefault();
      if (moved > 4) dragging = true;
      if (!dragging) return;
      speed = (clientY - last.y) / Math.max(1, event.timeStamp - last.at);
      last = { y: clientY, at: event.timeStamp };
      element.style.transform = `translateY(${Math.max(0, moved)}px)`;
    };
    const end = (event: TouchEvent) => {
      if (!dragging) return;
      dragging = false;
      // 停住之後才放手，不算往下甩。
      if (event.timeStamp - last.at > 90 || event.type === "touchcancel") speed = 0;
      slide(Math.max(0, moved), speed > 0.55 || moved > element.offsetHeight * 0.28);
    };
    element.addEventListener("touchstart", start, { passive: true });
    element.addEventListener("touchmove", move, { passive: false });
    element.addEventListener("touchend", end);
    element.addEventListener("touchcancel", end);
    return () => {
      element.removeEventListener("touchstart", start);
      element.removeEventListener("touchmove", move);
      element.removeEventListener("touchend", end);
      element.removeEventListener("touchcancel", end);
    };
  }, [open, slide]);

  return { sheet, close: () => slide(0, true) };
}
