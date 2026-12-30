import { useCallback, useEffect, useRef, useState } from "react";
import { applyChange, type Ink, type Stroke } from "./ink";
import { adoptGuestNotes, loadNewer, notebookOf, rescueEdits, restoreRescued, saveEdits, syncNotes, type InkRecord, type SyncResult } from "./ink-store";

export type InkStatus = "loading" | "unreadable" | "saved" | "saving" | "unsaved";
export type SyncStatus = SyncResult | "syncing";
type Step = { id: string; before: Stroke[]; after: Stroke[] };
const none: Stroke[] = [];

/** 停筆多久就存檔；一直寫不停的話，最久隔多久也要存一次。 */
const PAUSE = 350;
const LONGEST = 2500;

/** 停筆就存進這台裝置，有登入的話再同步到帳號。筆還在紙上時不存檔也不同步，書寫才不會頓。
 *  讀取成功之前 ink 是 null，此時不能書寫，以免蓋掉舊筆記。換帳號時要用 key 重新掛載。 */
export function useInk(userId: string | null) {
  const name = notebookOf(userId);
  const [ink, setInk] = useState<Ink | null>(null);
  const [status, setStatus] = useState<InkStatus>("loading");
  const [sync, setSync] = useState<SyncStatus>("syncing");
  const [past, setPast] = useState<Step[]>([]);
  const [future, setFuture] = useState<Step[]>([]);
  /** latest 是畫面上的筆跡，stored 是上次確認存在裝置裡的版本；兩者的差就是還沒存的修改。 */
  const latest = useRef<Ink>({});
  const stored = useRef(new Map<string, InkRecord>());
  const waiting = useRef(new Set<string>());
  const saving = useRef(false);
  const channel = useRef<BroadcastChannel | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const syncSoon = useRef<(delay: number) => void>(() => undefined);
  const writing = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const unsavedSince = useRef(0);
  const rescued = useRef(false);

  /** 換成裝置裡的新版本，但保留這段時間又寫下、還沒存的修改。 */
  const receive = useCallback((records: InkRecord[], sent?: Map<string, Stroke[]>) => {
    let next = latest.current;
    for (const record of records) {
      const now = next[record.id] ?? none;
      const from = sent?.get(record.id) ?? stored.current.get(record.id)?.strokes ?? none;
      const strokes = record.strokes === from ? now : applyChange(record.strokes, from, now);
      stored.current.set(record.id, record);
      if (strokes !== now) next = { ...next, [record.id]: strokes };
    }
    latest.current = next;
    setInk(next);
  }, []);

  const flush = useCallback(async () => {
    clearTimeout(saveTimer.current);
    if (saving.current || !waiting.current.size) return;
    saving.current = true;
    unsavedSince.current = 0;
    setStatus("saving");
    // 存檔期間又寫了新的筆畫，就接著再存一次。
    while (waiting.current.size) {
      const ids = [...waiting.current];
      waiting.current.clear();
      const sent = new Map(ids.map((id) => [id, latest.current[id] ?? none]));
      try {
        receive(await saveEdits(name, ids.map((id) => ({ id, from: stored.current.get(id)?.strokes ?? none, to: sent.get(id)!, seenAt: stored.current.get(id)?.at ?? -1 }))), sent);
      } catch {
        ids.forEach((id) => waiting.current.add(id));
        saving.current = false;
        setStatus("unsaved");
        return;
      }
    }
    saving.current = false;
    setStatus("saved");
    if (rescued.current) { rescued.current = false; rescueEdits(name, []); }
    channel.current?.postMessage("saved");
    syncSoon.current(2000);
  }, [name, receive]);

  /** 要離開畫面了：馬上存，並留一份來得及寫完的備份。 */
  const leave = useCallback(() => {
    const edits = Object.entries(latest.current).map(([id, to]) => ({ id, from: stored.current.get(id)?.strokes ?? none, to })).filter(({ from, to }) => from !== to);
    if (!edits.length) return;
    rescueEdits(name, edits);
    rescued.current = true;
    void flush();
  }, [flush, name]);

  const saveSoon = useCallback(() => {
    clearTimeout(saveTimer.current);
    if (writing.current || !waiting.current.size) return;
    unsavedSince.current ||= Date.now();
    saveTimer.current = setTimeout(() => void flush(), Math.max(0, Math.min(PAUSE, unsavedSince.current + LONGEST - Date.now())));
  }, [flush]);

  /** 筆碰到紙時傳 true，離開時傳 false。 */
  const setWriting = useCallback((on: boolean) => {
    writing.current = on;
    saveSoon();
  }, [saveSoon]);

  /** 直接換掉一頁的筆跡並排進存檔，不留復原步驟。 */
  const write = useCallback((id: string, strokes: Stroke[]) => {
    latest.current = { ...latest.current, [id]: strokes };
    waiting.current.add(id);
    setInk(latest.current);
    setStatus("saving");
    saveSoon();
  }, [saveSoon]);

  const reload = useCallback(async () => {
    try {
      if (!stored.current.size) {
        await restoreRescued(name);
        await adoptGuestNotes(name);
      }
      const newer = await loadNewer(name, (id) => stored.current.get(id)?.at ?? -1);
      // 讀的同時自己也可能剛存好更新的版本，別換回舊的。
      receive(newer.filter(({ id, at }) => at > (stored.current.get(id)?.at ?? -1)));
      setStatus((now) => now === "loading" || now === "unreadable" ? "saved" : now);
    } catch {
      setStatus((now) => now === "loading" ? "unreadable" : now);
    }
  }, [name, receive]);

  const syncNow = useCallback(async (): Promise<SyncStatus> => {
    if (!userId) return "signed-out";
    clearTimeout(timer.current);
    setSync("syncing");
    const result = await syncNotes(name, userId, () => { void reload(); channel.current?.postMessage("saved"); }).catch(() => "failed" as const);
    setSync(result);
    if (result === "failed") syncSoon.current(30_000);
    return result;
  }, [name, reload, userId]);

  useEffect(() => {
    let left = false;
    syncSoon.current = (delay) => {
      clearTimeout(timer.current);
      if (userId && !left) timer.current = setTimeout(() => { if (writing.current) syncSoon.current(1000); else void syncNow(); }, delay);
    };
    // eslint-disable-next-line react-hooks/set-state-in-effect -- notes live in IndexedDB, outside React.
    void reload().then(() => syncSoon.current(0));
    const other = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(name);
    channel.current = other;
    if (other) other.onmessage = () => void reload();
    // 回到畫面時拿別台裝置的新筆記；離開畫面時把剛寫的送出去。
    const onVisible = () => { if (!document.hidden) void reload(); syncSoon.current(0); };
    const onOnline = () => syncSoon.current(0);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    return () => {
      // 離開書本時還沒同步的，直接送出，不等計時。
      left = true;
      clearTimeout(timer.current);
      syncSoon.current = () => { if (userId) void syncNotes(name, userId, () => undefined).catch(() => undefined); };
      syncSoon.current(0);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
      void flush();
      other?.close();
      channel.current = null;
    };
  }, [flush, name, reload, syncNow, userId]);

  const remember = useCallback((step: Step) => {
    setPast((steps) => [...steps.slice(-199), step]);
    setFuture([]);
  }, []);

  const read = useCallback((id: string) => latest.current[id] ?? none, []);

  /** 只復原眼前的書頁；別台裝置剛加上的筆跡不受影響。 */
  function stepBack(ids: string[]) {
    const step = past.findLast(({ id }) => ids.includes(id));
    if (!step) return;
    setPast(past.filter((item) => item !== step));
    setFuture([...future, step]);
    write(step.id, applyChange(read(step.id), step.after, step.before));
  }

  function stepForward(ids: string[]) {
    const step = future.findLast(({ id }) => ids.includes(id));
    if (!step) return;
    setFuture(future.filter((item) => item !== step));
    setPast([...past, step]);
    write(step.id, applyChange(read(step.id), step.before, step.after));
  }

  return { ink, status, sync, read, write, setWriting, leave, remember, reload, retry: flush, syncNow, past, future, stepBack, stepForward };
}
