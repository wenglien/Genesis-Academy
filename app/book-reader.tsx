"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { bookPages, lessonPage, hexagramPage, pageOf, spreadOf, turnFrom } from "./book-outline";
import { PageContent, isCover } from "./book-pages";
import { beginnerLessons } from "./beginner-lessons";
import { hexagrams } from "./content";
import { Icon, type IconName } from "./icons";
import { PAGE_HEIGHT, PAGE_WIDTH, addPoint, drawStroke, inkColors, inkSizes, makeBackup, mergeInk, readBackup, touchesStroke, type Ink, type InkTool, type Stroke } from "./ink";
import type { Account } from "./use-account";
import { useInk, type SyncStatus } from "./use-ink";

const LAST_PAGE = "taiyi-book-page";
const blank: Stroke[] = [];

export function rememberedPage() {
  try { return pageOf(localStorage.getItem(LAST_PAGE) ?? ""); } catch { return 0; }
}

/** 畫布上已經有哪些筆畫。寫字時只補新的，不必每一筆都重畫整頁。 */
const painted = new WeakMap<HTMLCanvasElement, Stroke[]>();

function InkCanvas({ strokes, scale }: { strokes: Stroke[]; scale: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const element = canvas.current!;
    const ratio = scale * Math.min(3, window.devicePixelRatio || 1);
    const width = Math.round(PAGE_WIDTH * ratio);
    let before = painted.get(element);
    if (element.width !== width) {
      element.width = width;
      element.height = Math.round(PAGE_HEIGHT * ratio);
      before = undefined;
    }
    if (before === strokes) return;
    const context = element.getContext("2d")!;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    let from = before?.length ?? 0;
    if (!before || before.length > strokes.length || before.some((stroke, index) => strokes[index] !== stroke)) {
      context.clearRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);
      from = 0;
    }
    for (const stroke of strokes.slice(from)) drawStroke(context, stroke);
    painted.set(element, strokes);
  }, [strokes, scale]);
  return <canvas ref={canvas} aria-hidden="true" />;
}

type PageProps = { index: number | null; ink: Ink | null; scale: number; onOpen: (index: number) => void };

function Page({ index, ink, scale, onOpen }: PageProps) {
  if (index === null) return null;
  const page = bookPages[index];
  const cover = isCover(index);
  return <article className={`book-page ${cover ? "is-cover" : index % 2 ? "is-left" : "is-right"}`} data-page={cover ? undefined : page.id} aria-label={page.title}>
    {!cover && <p className="book-running">{page.title}</p>}
    <div className="book-body"><PageContent page={page} onOpen={onOpen} /></div>
    {!cover && <p className="book-number">{index}</p>}
    {!cover && <InkCanvas strokes={ink?.[page.id] ?? blank} scale={scale} />}
  </article>;
}

type Gesture =
  | { kind: "draw"; pointer: number; id: string; page: Element; canvas: HTMLCanvasElement; stroke: Stroke; before: Stroke[] }
  | { kind: "erase"; pointer: number; id: string; page: Element; before: Stroke[]; x: number; y: number }
  | { kind: "swipe"; pointer: number; x: number; y: number; at: number };
type Tool = InkTool | "eraser";
const tools: { id: Tool; name: string; icon: IconName }[] = [{ id: "pen", name: "筆", icon: "pen" }, { id: "marker", name: "螢光筆", icon: "marker" }, { id: "eraser", name: "橡皮擦", icon: "eraser" }];
const ERASER = 9;
/** 翻頁要是一根手指俐落地劃過。剛停筆、接觸面積大、慢慢拖或同時好幾點，多半是手掌。 */
const PALM = { afterPen: 1000, width: 60, slow: 600 };

function pagePoint(page: Element, event: { clientX: number; clientY: number }) {
  const { left, top, width, height } = page.getBoundingClientRect();
  return [(event.clientX - left) / width * PAGE_WIDTH, (event.clientY - top) / height * PAGE_HEIGHT] as const;
}

/** 觸控筆才有真正的壓力值；滑鼠與手指一律用中間粗細。 */
const pressureOf = (event: PointerEvent) => event.pointerType === "pen" && event.pressure ? event.pressure : 0.5;

/** 登入後才會顯示：筆記存好了，那同步了嗎？ */
const syncText: Record<SyncStatus, string> = { syncing: "同步中…", synced: "已同步", offline: "離線，已存在裝置", failed: "稍後再同步", "signed-out": "請重新登入" };

type Props = { account: Account; page: number; onPage: (index: number) => void; onExit: () => void; onStudy: () => void };

/** 全螢幕的書：橫放時攤開兩頁，直放時一次一頁。 */
export function BookReader({ account, page, onPage, onExit, onStudy }: Props) {
  const notes = useInk(account.user?.id ?? null);
  const { ink, status, read, write, remember } = notes;
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [turn, setTurn] = useState<{ from: number; to: number } | null>(null);
  const [tool, setTool] = useState<Tool>("pen");
  const [style, setStyle] = useState<Record<InkTool, { color: number; size: number }>>({ pen: { color: 0, size: 1 }, marker: { color: 0, size: 1 } });
  const [finger, setFinger] = useState(false);
  /** 目錄打開在第幾個分類；null 是關著。 */
  const [directory, setDirectory] = useState<number | null>(null);
  const [homeTip, setHomeTip] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const penAt = useRef(-Infinity);

  const spread = size !== null && size.width >= 700 && size.width / size.height > 1.15;
  const scale = size ? Math.max(0.2, Math.min((size.width - (spread ? 40 : 24)) / (PAGE_WIDTH * (spread ? 2 : 1)), (size.height - 16) / PAGE_HEIGHT)) : 1;
  const sidesOf = (index: number): [number | null, number | null] => spread ? spreadOf(index) : [null, index];
  const visible = sidesOf(page).filter((index) => index !== null && !isCover(index)).map((index) => bookPages[index!].id);
  const canUndo = notes.past.some(({ id }) => visible.includes(id));
  const canRedo = notes.future.some(({ id }) => visible.includes(id));

  const open = useCallback((to: number) => {
    setDirectory(null);
    if (to === page) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sameSpread = spread && spreadOf(to)[0] === spreadOf(page)[0];
    setTurn(still || sameSpread ? null : { from: page, to });
    onPage(to);
  }, [onPage, page, spread]);
  const flip = (direction: 1 | -1) => open(turnFrom(page, direction, spread));

  useEffect(() => { try { localStorage.setItem(LAST_PAGE, bookPages[page].id); } catch { /* 記不住頁碼不影響閱讀 */ } }, [page]);

  useEffect(() => {
    const element = stage.current!;
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(element);
    // iPadOS 會把觸控筆的快速筆畫當成捲動或選字，touch-action 之外還要擋掉 touchmove。
    const hold = (event: TouchEvent) => { if (event.cancelable) event.preventDefault(); };
    element.addEventListener("touchmove", hold, { passive: false });
    return () => { observer.disconnect(); element.removeEventListener("touchmove", hold); };
  }, []);

  useEffect(() => {
    // 只有 iOS／iPadOS 的 Safari 有 standalone；false 代表不是從主畫面開啟。
    // eslint-disable-next-line react-hooks/set-state-in-effect -- depends on the browser, unknown while prerendering.
    try { setHomeTip((navigator as { standalone?: boolean }).standalone === false && !localStorage.getItem("taiyi-book-tip")); } catch { /* 不提示也無妨 */ }
  }, []);

  function begin(event: ReactPointerEvent) {
    const isPen = event.pointerType === "pen";
    if (isPen) penAt.current = event.timeStamp;
    if (event.button !== 0 && !(isPen && event.button === 5)) return;
    const target = event.target as Element;
    if (target.closest("button, a")) return;
    // 筆一碰到紙，就放棄手掌造成的滑動；寫到一半時也不理會其他手指。
    if (gesture.current?.kind === "swipe") gesture.current = null;
    if (gesture.current) return;
    if (event.pointerType === "touch" && !finger) {
      if (event.isPrimary && event.timeStamp - penAt.current > PALM.afterPen && Math.max(event.width, event.height) < PALM.width) gesture.current = { kind: "swipe", pointer: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp };
      return;
    }
    const element = target.closest("[data-page]");
    const id = element?.getAttribute("data-page");
    if (!element || !id || !ink || turn) return;
    stage.current!.setPointerCapture(event.pointerId);
    const [x, y] = pagePoint(element, event);
    // 有些觸控筆尾端就是橡皮擦（buttons 32）。
    if (tool === "eraser" || event.buttons & 32) {
      gesture.current = { kind: "erase", pointer: event.pointerId, id, page: element, before: read(id), x, y };
      erase(gesture.current, x, y);
      return;
    }
    const stroke: Stroke = { tool, ...style[tool], points: [] };
    addPoint(stroke, x, y, pressureOf(event.nativeEvent));
    gesture.current = { kind: "draw", pointer: event.pointerId, id, page: element, canvas: element.querySelector("canvas")!, stroke, before: read(id) };
  }

  function erase(active: Extract<Gesture, { kind: "erase" }>, x: number, y: number) {
    const strokes = read(active.id);
    const steps = Math.max(1, Math.ceil(Math.hypot(x - active.x, y - active.y) / ERASER));
    const path = Array.from({ length: steps }, (_, index) => [active.x + (x - active.x) * (index + 1) / steps, active.y + (y - active.y) * (index + 1) / steps]);
    const kept = strokes.filter((stroke) => !path.some(([atX, atY]) => touchesStroke(stroke, atX, atY, ERASER)));
    active.x = x;
    active.y = y;
    if (kept.length < strokes.length) write(active.id, kept);
  }

  function move(event: ReactPointerEvent) {
    if (event.pointerType === "pen") penAt.current = event.timeStamp;
    const active = gesture.current;
    if (!active || active.pointer !== event.pointerId) return;
    if (active.kind === "swipe") {
      const dx = event.clientX - active.x;
      if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(event.clientY - active.y) * 1.6) return;
      gesture.current = null;
      if (event.timeStamp - active.at < PALM.slow) flip(dx < 0 ? 1 : -1);
      return;
    }
    const merged = event.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const sample of merged.length ? merged : [event.nativeEvent]) {
      const [x, y] = pagePoint(active.page, sample);
      if (active.kind === "erase") { erase(active, x, y); continue; }
      const start = active.stroke.points.length / 3;
      if (addPoint(active.stroke, x, y, pressureOf(sample))) drawStroke(active.canvas.getContext("2d")!, active.stroke, start, false);
    }
  }

  const finish = useCallback(() => {
    const active = gesture.current;
    gesture.current = null;
    if (!active || active.kind === "swipe") return;
    const before = active.kind === "erase" ? active.before : read(active.id);
    if (active.kind === "draw") {
      const { canvas, stroke, id } = active;
      const after = [...before, stroke];
      drawStroke(canvas.getContext("2d")!, stroke, stroke.points.length / 3);
      // 書寫途中若剛好併入別台裝置的筆跡，畫布已經重畫過，就讓這一筆整條再畫一次。
      if (before === active.before && (painted.get(canvas) === before || !before.length)) painted.set(canvas, after);
      write(id, after);
      if (!before.length) { onStudy(); void navigator.storage?.persist?.().catch(() => false); }
    }
    const after = read(active.id);
    if (after !== before) remember({ id: active.id, before, after });
  }, [onStudy, read, remember, write]);

  function end(event: ReactPointerEvent) {
    if (event.pointerType === "pen") penAt.current = event.timeStamp;
    if (gesture.current?.pointer === event.pointerId) finish();
  }

  // 寫到一半切換 App 或鎖定螢幕，也把這一筆留下來。
  useEffect(() => {
    const onHide = () => { if (document.hidden) finish(); };
    document.addEventListener("visibilitychange", onHide);
    return () => { document.removeEventListener("visibilitychange", onHide); finish(); };
  }, [finish]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (directory !== null || (event.target as Element).closest?.("input")) return;
      if (event.key === "ArrowRight" || event.key === "PageDown") flip(1);
      else if (event.key === "ArrowLeft" || event.key === "PageUp") flip(-1);
      else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") { event.preventDefault(); if (event.shiftKey) notes.stepForward(visible); else notes.stepBack(visible); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  function clearPage(id: string) {
    const before = read(id);
    write(id, blank);
    remember({ id, before, after: blank });
  }

  function dismissTip() {
    setHomeTip(false);
    try { localStorage.setItem("taiyi-book-tip", "1"); } catch { /* 下次再提示 */ }
  }

  const [left, right] = sidesOf(page);
  const forward = turn !== null && turn.to > turn.from;
  const lower = turn ? sidesOf(Math.min(turn.from, turn.to)) : null;
  const upper = turn ? sidesOf(Math.max(turn.from, turn.to)) : null;
  const shared = { ink, scale, onOpen: open };
  const progress = page / (bookPages.length - 1);
  const clearable = visible.filter((id) => ink?.[id]?.length);
  const numbers = sidesOf(page).filter((index) => index !== null).join("–");
  const signedOut = account.expired || notes.sync === "signed-out";
  const savedText = !account.user ? (account.enabled ? "已保存・登入同步" : "已保存") : syncText[signedOut ? "signed-out" : notes.sync];
  const statusText = { loading: "讀取筆記中…", unreadable: "", saved: savedText, saving: "保存中…", unsaved: "" }[status];

  return <main className="book" aria-label="手寫書本">
    <header className="book-bar">
      <button className="book-button with-text" onClick={onExit}>← 回學堂</button>
      <button className="book-button with-text" onClick={() => setDirectory(0)}><Icon name="list" />目錄</button>
      <span className="book-gap" />
      <div className="book-group" role="group" aria-label="書寫工具">{tools.map((item) => <button className="book-button" onClick={() => setTool(item.id)} aria-pressed={tool === item.id} aria-label={item.name} title={item.name} key={item.id}><Icon name={item.icon} /></button>)}</div>
      {tool === "eraser"
        ? <div className="book-group book-clear">{(clearable.length ? clearable : [""]).map((id) => <button className="book-button with-text" onClick={() => clearPage(id)} disabled={!id} key={id}>{clearable.length > 1 ? `清空${pageOf(id) % 2 ? "左頁" : "右頁"}` : "清空這一頁"}</button>)}</div>
        : <>
          <div className="book-group" role="group" aria-label="顏色">{inkColors[tool].map(({ name, value }, color) => <button className="book-button book-color" style={{ "--ink-color": value } as CSSProperties} onClick={() => setStyle({ ...style, [tool]: { ...style[tool], color } })} aria-pressed={style[tool].color === color} aria-label={name} title={name} key={name}><i /></button>)}</div>
          <div className="book-group" role="group" aria-label="粗細">{inkSizes[tool].map((_, at) => <button className="book-button book-size" onClick={() => setStyle({ ...style, [tool]: { ...style[tool], size: at } })} aria-pressed={style[tool].size === at} aria-label={["細", "中", "粗"][at]} title={["細", "中", "粗"][at]} key={at}><i style={{ height: 2 + at * 3 }} /></button>)}</div>
        </>}
      <div className="book-group">
        <button className="book-button" onClick={() => notes.stepBack(visible)} disabled={!canUndo} aria-label="復原" title="復原"><Icon name="undo" /></button>
        <button className="book-button" onClick={() => notes.stepForward(visible)} disabled={!canRedo} aria-label="重做" title="重做"><Icon name="redo" /></button>
      </div>
      <button className="book-button" onClick={() => setFinger(!finger)} aria-pressed={finger} aria-label="用手指書寫" title="用手指書寫（開啟後請用箭頭翻頁）"><Icon name="hand" /></button>
    </header>

    {status === "unsaved" && <div className="book-alert" role="alert"><p>剛才的筆記沒有存進這台裝置，可能是空間不足。先別關閉這一頁。</p><button onClick={() => void notes.retry()}>再存一次</button><button onClick={() => setDirectory(ACCOUNT_TAB)}>先備份</button></div>}
    {status === "unreadable" && <div className="book-alert" role="alert"><p>讀不到這台裝置裡的筆記，所以先暫停書寫，避免蓋掉舊的內容。無痕模式可能無法保存筆記。</p><button onClick={() => void notes.reload()}>再讀一次</button></div>}
    {homeTip && !account.user && !status.startsWith("un") && <div className="book-alert is-tip"><p>開始寫之前，建議先按 Safari 的「分享」→「加入主畫面」，以後都從主畫面打開。只用瀏覽器的話，太久沒開網站，系統可能會清掉筆記。</p><button onClick={dismissTip}>知道了</button></div>}

    <div className="book-stage" ref={stage} onPointerDown={begin} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
      {size && <div className={`book-volume ${spread ? "is-spread" : "is-single"} ${!turn && isCover(page) ? "is-closed" : ""} ${page ? "at-end" : ""}`} style={{ "--scale": scale, "--before": progress, "--after": 1 - progress } as CSSProperties}>
        {spread && <div className="book-side at-left"><Page index={lower ? lower[0] : left} {...shared} /></div>}
        <div className="book-side at-right"><Page index={upper ? upper[1] : right} {...shared} /></div>
        {turn && lower && upper && <div className={`book-leaf ${forward ? "is-forward" : "is-backward"}`} key={`${turn.from}-${turn.to}`} onAnimationEnd={(event) => { if (event.target === event.currentTarget) setTurn(null); }}>
          <div className="book-face is-front"><Page index={lower[1]} {...shared} /></div>
          <div className="book-face is-back">{upper[0] === null ? <div className="book-page is-left" /> : <Page index={upper[0]} {...shared} />}</div>
        </div>}
      </div>}
    </div>

    <div className="book-foot">
      <button className="book-button" onClick={() => flip(-1)} disabled={turnFrom(page, -1, spread) === page} aria-label="上一頁">←</button>
      <input type="range" min={0} max={bookPages.length - 1} value={page} onChange={(event) => { setTurn(null); onPage(Number(event.target.value)); }} aria-label="翻到第幾頁" aria-valuetext={`${bookPages[page].title}，第 ${page} 頁`} />
      <p><b>{bookPages[page].title}</b><span>{isCover(page) ? "" : `第 ${numbers} 頁`}</span></p>
      <button className="book-status" onClick={() => setDirectory(ACCOUNT_TAB)}><span role="status">{statusText}</span></button>
      <button className="book-button" onClick={() => flip(1)} disabled={turnFrom(page, 1, spread) === page} aria-label="下一頁">→</button>
    </div>

    {directory !== null && <Directory account={account} sync={signedOut ? "signed-out" : notes.sync} onSync={notes.syncNow} start={directory} page={page} ink={ink} onOpen={open} onClose={() => setDirectory(null)} onRestore={(incoming) => { const changed = mergeInk(ink ?? {}, incoming); for (const [id, strokes] of Object.entries(changed)) write(id, strokes); return Object.keys(changed).length; }} />}
  </main>;
}

const accountText: Record<SyncStatus, string> = {
  syncing: "正在同步筆記…",
  synced: "筆記都已經同步到你的帳號。",
  offline: "現在沒有網路。筆記先存在這台裝置，連上網路就會自動同步。",
  failed: "暫時連不上伺服器。筆記先存在這台裝置，稍後會再試。",
  "signed-out": "登入已經過期。筆記先存在這台裝置，重新登入後就會同步。",
};
type DirectoryProps = { account: Account; sync: SyncStatus; onSync: () => Promise<unknown>; start: number; page: number; ink: Ink | null; onOpen: (index: number) => void; onClose: () => void; onRestore: (incoming: Ink) => number };
const directoryTabs = ["十八課", "六十四卦", "我的筆記", "帳號與備份"];
const ACCOUNT_TAB = 3;

function Directory({ account, sync, onSync, start, page, ink, onOpen, onClose, onRestore }: DirectoryProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState(start);
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const written = bookPages.flatMap(({ id, title }, index) => ink?.[id]?.length ? [{ id, title, index }] : []);
  const current = bookPages[page];

  useEffect(() => { dialog.current?.showModal(); }, []);

  async function act(work: () => Promise<string | null>) {
    setBusy(true);
    setProblem(await work() ?? "");
    setBusy(false);
  }

  async function backUp() {
    const day = new Date();
    const name = `taiyi-notes-${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}.json`;
    const file = new File([makeBackup(ink ?? {})], name, { type: "application/json" });
    // 從主畫面開啟的 iPad App 不能直接下載，改用系統分享存到「檔案」。
    if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); setMessage("備份檔已經交給你選的地方。"); return; } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") { setMessage("還沒有備份，你剛才取消了。"); return; }
      }
    }
    const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    setMessage(`已經下載「${name}」。`);
  }

  async function restore(file: File | undefined) {
    if (!file) return;
    try {
      const count = onRestore(readBackup(await file.text()));
      setMessage(count ? `已經把備份併進 ${count} 頁，原本的筆記都還在。` : "備份裡的筆記這台裝置都有了，沒有變動。");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "這個檔案讀不出來。");
    }
  }

  return <dialog className="book-directory" ref={dialog} onClose={onClose} aria-label="目錄">
    <header><h2>目錄</h2><button className="book-button with-text" onClick={() => dialog.current?.close()}>關閉</button></header>
    <nav aria-label="目錄分類">{directoryTabs.map((name, index) => <button aria-pressed={tab === index} onClick={() => setTab(index)} key={name}>{name}</button>)}</nav>
    {tab === 0 && <ol className="directory-lessons">{beginnerLessons.map(({ title }, index) => <li key={title}><button aria-current={current.kind === "lesson" && current.lesson === index + 1 ? "true" : undefined} onClick={() => onOpen(lessonPage(index + 1))}><i>{index + 1}</i>{title}</button></li>)}</ol>}
    {tab === 1 && <ol className="directory-hexagrams">{hexagrams.map(({ number, name }) => <li key={number}><button aria-current={current.kind === "hexagram" && current.hexagram === number ? "true" : undefined} onClick={() => onOpen(hexagramPage(number))}><i>{number}</i>{name}</button></li>)}</ol>}
    {tab === 2 && (written.length ? <ol className="directory-notes">{written.map(({ id, title, index }) => <li key={id}><button onClick={() => onOpen(index)}><span className="directory-thumb"><InkCanvas strokes={ink![id]} scale={0.2} /></span><b>{title}</b><small>第 {index} 頁</small></button></li>)}</ol> : <p>還沒有筆記。在任何一頁寫下第一筆，就會出現在這裡。</p>)}
    {tab === ACCOUNT_TAB && <div className="directory-backup">
      {account.enabled && !account.user && <><h3>帳號</h3><p>登入後，筆記會跟著帳號走，換一台平板也看得到。{written.length > 0 && `這台裝置上已經寫的 ${written.length} 頁，會一起放進你的帳號。`}</p><button className="primary-button" onClick={() => void act(account.signIn)} disabled={busy}>使用 Google 登入</button></>}
      {account.user && <><h3>帳號</h3><p>{account.user.name}（{account.user.email}）<br />{accountText[sync]}</p><div className="directory-actions">{sync === "signed-out" ? <button className="primary-button" onClick={() => void act(account.signIn)} disabled={busy}>重新登入</button> : <button className="primary-button" onClick={() => void onSync()} disabled={sync === "syncing"}>立即同步</button>}<button className="write-button is-plain" onClick={() => void act(account.signOut)} disabled={busy}>登出</button></div></>}
      {account.enabled && <p role="alert">{problem}</p>}
      <h3>備份檔</h3>
      <p>{account.user ? "想自己留一份的話，可以另外存成檔案。" : "目前筆記只保存在這台裝置的瀏覽器裡。清除瀏覽器資料或換裝置之前，先存一份備份檔。"}</p>
      <button className="primary-button" onClick={() => void backUp()} disabled={!written.length}>備份 {written.length} 頁筆記</button>
      <label>從備份檔還原<input type="file" accept=".json,application/json" disabled={!ink} onChange={(event) => { void restore(event.target.files?.[0]); event.target.value = ""; }} /></label>
      <p>還原時會把備份併進現在的筆記，不會刪掉任何一筆。</p>
      <p role="status">{message}</p>
    </div>}
  </dialog>;
}
