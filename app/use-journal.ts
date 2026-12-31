import { useCallback, useEffect, useRef, useState } from "react";
import type { JournalEntry } from "./journal";
import { isJournalKey, readJournal, removeEntry, saveEntry, syncJournal } from "./journal-store";

export type Journal = {
  entries: JournalEntry[];
  /** 存不進這台裝置的原因；平常是空的。 */
  problem: string;
  save: (entry: JournalEntry) => boolean;
  remove: (id: number) => boolean;
};

/** 占問日記：先存在裝置，登入後和帳號互相補齊。ready 之前還不知道是誰，先不讀。 */
export function useJournal(ready: boolean, userId: string | null): Journal {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [problem, setProblem] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const sync = useCallback(async () => {
    if (!userId) return;
    clearTimeout(timer.current);
    // 沒網路或登入過期就先留在裝置上，下次打開、回到畫面或再修改時會再試。
    try { setEntries(await syncJournal(userId)); } catch { /* 日記仍在裝置上 */ }
  }, [userId]);

  useEffect(() => {
    if (!ready) return;
    const show = () => setEntries(readJournal(userId));
    show();
    const onStorage = ({ key }: StorageEvent) => { if (isJournalKey(key)) show(); };
    window.addEventListener("storage", onStorage);
    const stop = () => window.removeEventListener("storage", onStorage);
    if (!userId) return stop;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the state changes only after the server answers.
    void sync();
    const onVisible = () => { if (!document.hidden) void sync(); };
    const onOnline = () => void sync();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    return () => {
      stop();
      clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
    };
  }, [ready, sync, userId]);

  const change = useCallback((work: () => JournalEntry[]) => {
    try { setEntries(work()); } catch { setProblem("這台裝置的空間不足，剛才的內容還沒存下來。先複製起來，清出空間後再試一次。"); return false; }
    setProblem("");
    clearTimeout(timer.current);
    if (userId) timer.current = setTimeout(() => void sync(), 1500);
    return true;
  }, [sync, userId]);
  const save = useCallback((entry: JournalEntry) => change(() => saveEntry(userId, entry)), [change, userId]);
  const remove = useCallback((id: number) => change(() => removeEntry(userId, id)), [change, userId]);

  return { entries, problem, save, remove };
}
