import { useCallback, useEffect, useRef, useState } from "react";
import { emptyProgress, mergeProgress, sameProgress, type Progress } from "./progress";
import { readProgress, syncProgress, writeProgress } from "./progress-store";

/** 學習進度：先存在裝置，登入後和帳號互相補齊。ready 之前還不知道是誰，先不讀。 */
export function useProgress(ready: boolean, userId: string | null) {
  const [progress, setProgress] = useState<Progress>(emptyProgress);
  const latest = useRef<Progress>(emptyProgress);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const show = useCallback((next: Progress) => {
    if (sameProgress(latest.current, next)) return;
    latest.current = next;
    setProgress(next);
  }, []);

  const sync = useCallback(async () => {
    if (!userId) return;
    clearTimeout(timer.current);
    // 沒網路或登入過期就先留在裝置上，下次打開、回到畫面或再有進度時會再試。
    try { show(await syncProgress(userId)); } catch { /* 進度仍在裝置上 */ }
  }, [show, userId]);

  useEffect(() => {
    if (!ready) return;
    latest.current = readProgress(userId);
    setProgress(latest.current);
    if (!userId) return;
    void sync();
    const onVisible = () => { if (!document.hidden) void sync(); };
    const onOnline = () => void sync();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    return () => {
      clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
    };
  }, [ready, sync, userId]);

  /** 加上新的進度。只會增加，不會把原本的成績改低。 */
  const record = useCallback((added: Partial<Progress>) => {
    const next = mergeProgress(latest.current, { ...emptyProgress, ...added });
    if (sameProgress(latest.current, next)) return;
    latest.current = next;
    setProgress(next);
    writeProgress(userId, next);
    clearTimeout(timer.current);
    if (userId) timer.current = setTimeout(() => void sync(), 1500);
  }, [sync, userId]);

  return { progress, record };
}
