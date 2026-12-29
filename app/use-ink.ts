import { useCallback, useEffect, useRef, useState } from "react";
import type { Ink, Stroke } from "./ink";
import { loadPages, savePages } from "./ink-store";

export type InkStatus = "loading" | "unreadable" | "saved" | "saving" | "unsaved";
type Step = { id: string; before: Stroke[]; after: Stroke[] };
const none: Stroke[] = [];

/** 每寫完一筆就存檔。讀取成功之前 ink 是 null，此時不能書寫，以免空白頁蓋掉舊筆記。 */
export function useInk() {
  const [ink, setInk] = useState<Ink | null>(null);
  const [status, setStatus] = useState<InkStatus>("loading");
  const [past, setPast] = useState<Step[]>([]);
  const [future, setFuture] = useState<Step[]>([]);
  const latest = useRef<Ink>({});
  const stamps = useRef<Record<string, number>>({});
  const waiting = useRef(new Set<string>());
  const saving = useRef(false);
  const channel = useRef<BroadcastChannel | null>(null);

  const flush = useCallback(async () => {
    if (saving.current) return;
    saving.current = true;
    setStatus("saving");
    // 存檔期間又寫了新的筆畫，就接著再存一次最新的內容。
    while (waiting.current.size) {
      const ids = [...waiting.current];
      waiting.current.clear();
      try {
        await savePages(ids.map((id) => ({ id, strokes: latest.current[id], at: stamps.current[id] })));
      } catch {
        ids.forEach((id) => waiting.current.add(id));
        saving.current = false;
        setStatus("unsaved");
        return;
      }
    }
    saving.current = false;
    setStatus("saved");
    channel.current?.postMessage("saved");
  }, []);

  /** 直接換掉一頁的筆跡並存檔，不留復原步驟。 */
  const write = useCallback((id: string, strokes: Stroke[]) => {
    latest.current = { ...latest.current, [id]: strokes };
    stamps.current[id] = Math.max(Date.now(), (stamps.current[id] ?? 0) + 1);
    waiting.current.add(id);
    setInk(latest.current);
    void flush();
  }, [flush]);

  const reload = useCallback(async () => {
    try {
      const newer = (await loadPages()).filter(({ id, at }) => at > (stamps.current[id] ?? -1));
      if (newer.length) {
        const ids = new Set(newer.map(({ id }) => id));
        latest.current = { ...latest.current, ...Object.fromEntries(newer.map(({ id, strokes }) => [id, strokes])) };
        for (const { id, at } of newer) { stamps.current[id] = at; waiting.current.delete(id); }
        setPast((steps) => steps.filter(({ id }) => !ids.has(id)));
        setFuture((steps) => steps.filter(({ id }) => !ids.has(id)));
      }
      setInk(latest.current);
      setStatus((now) => now === "loading" || now === "unreadable" ? "saved" : now);
    } catch {
      setStatus((now) => now === "loading" ? "unreadable" : now);
    }
  }, []);

  useEffect(() => {
    void reload();
    const other = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("taiyi-book");
    channel.current = other;
    if (other) other.onmessage = () => void reload();
    const onVisible = () => { if (!document.hidden) void reload(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      other?.close();
      channel.current = null;
    };
  }, [reload]);

  const remember = useCallback((step: Step) => {
    setPast((steps) => [...steps.slice(-199), step]);
    setFuture([]);
  }, []);

  const read = useCallback((id: string) => latest.current[id] ?? none, []);

  /** 只復原眼前的書頁，不會悄悄改到別頁。 */
  function stepBack(ids: string[]) {
    const step = past.findLast(({ id }) => ids.includes(id));
    if (!step) return;
    setPast(past.filter((item) => item !== step));
    setFuture([...future, step]);
    write(step.id, step.before);
  }

  function stepForward(ids: string[]) {
    const step = future.findLast(({ id }) => ids.includes(id));
    if (!step) return;
    setFuture(future.filter((item) => item !== step));
    setPast([...past, step]);
    write(step.id, step.after);
  }

  return { ink, status, read, write, remember, reload, retry: flush, past, future, stepBack, stepForward };
}
