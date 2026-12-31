"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { flushSync } from "react-dom";
import { bookPages, lessonPage, hexagramPage, pageOf, spreadOf, topicPage, turnFrom } from "./book-outline";
import { topics } from "./yi-topics";
import { PageContent, isCover } from "./book-pages";
import { rememberPage } from "./book-place";
import { beginnerLessons } from "./beginner-lessons";
import { hexagrams } from "./content";
import { Icon, type IconName } from "./icons";
import { PAGE_HEIGHT, PAGE_WIDTH, addPoint, drawStroke, inkColors, inkSizes, makeBackup, mergeInk, readBackup, touchesStroke, type Ink, type InkTool, type Stroke } from "./ink";
import { SignInNotice } from "./account-card";
import { AskPanel } from "./ask-panel";
import type { Account } from "./use-account";
import { useInk, type SyncStatus } from "./use-ink";
import { usePageTurn, type Turn } from "./use-page-turn";

const blank: Stroke[] = [];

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

const inkOf = (page: HTMLElement) => { const canvas = page.querySelector("canvas"); return canvas && painted.get(canvas)?.length ? canvas : null; };

type PageProps = { index: number; strokes: Stroke[]; scale: number; onOpen: (index: number) => void };

const Page = memo(function Page({ index, strokes, scale, onOpen }: PageProps) {
  const page = bookPages[index];
  const cover = isCover(index);
  return <article className={`book-page ${cover ? "is-cover" : index % 2 ? "is-left" : "is-right"}`} data-page={cover ? undefined : page.id} aria-label={page.title}>
    {!cover && <p className="book-running">{page.title}</p>}
    <div className="book-body"><PageContent page={page} onOpen={onOpen} /></div>
    {!cover && <p className="book-number">{index}</p>}
    {!cover && <InkCanvas strokes={strokes} scale={scale} />}
  </article>;
});

type Box = { left: number; top: number; width: number; height: number };
type Gesture =
  | { kind: "draw"; pointer: number; id: string; box: Box; canvas: HTMLCanvasElement; stroke: Stroke; before: Stroke[]; ahead: number[] }
  | { kind: "erase"; pointer: number; id: string; box: Box; before: Stroke[]; x: number; y: number }
  /** pulling：已經拖著書頁走。cover：點在封面上，放開就翻開。 */
  | { kind: "swipe"; pointer: number; x: number; y: number; at: number; pulling: boolean; cover: boolean };
type Tool = InkTool | "eraser";
const tools: { id: Tool; name: string; icon: IconName }[] = [{ id: "pen", name: "筆", icon: "pen" }, { id: "marker", name: "螢光筆", icon: "marker" }, { id: "eraser", name: "橡皮擦", icon: "eraser" }];
const ERASER = 9;
/** 透明畫布平常的邊長，夠寫一個字；線拉得更長才放大。 */
const LIVE_SIZE = 300;
/** 手指要移動多少才算在拖，手抖不算。 */
const SLACK = 7;
/** 剛停筆，或接觸面積太大、同時好幾點，多半是手掌，不拿來翻頁。iPad 的指尖約 40 到 80。 */
const PALM = { afterPen: 800, width: 110 };

const pagePoint = ({ left, top, width, height }: Box, event: { clientX: number; clientY: number }) => [(event.clientX - left) / width * PAGE_WIDTH, (event.clientY - top) / height * PAGE_HEIGHT] as const;

/** 觸控筆才有真正的壓力值；滑鼠與手指一律用中間粗細。筆尖剛碰到紙時壓力常是 0，沿用上一點，才不會起筆就一坨。 */
const pressureOf = (event: PointerEvent, last = 0.2) => event.pointerType === "pen" ? event.pressure || last : 0.5;

/** 登入後才會顯示：筆記存好了，那同步了嗎？ */
const syncText: Record<SyncStatus, string> = { syncing: "同步中…", synced: "已同步", offline: "離線，已存在裝置", failed: "稍後再同步", "signed-out": "請重新登入" };

type Props = { account: Account; page: number; onPage: (index: number) => void; onExit: () => void; onStudy: () => void };

/** 全螢幕的書：橫放時攤開兩頁，直放時一次一頁。 */
export function BookReader({ account, page, onPage: showPage, onExit, onStudy }: Props) {
  const notes = useInk(account.user?.id ?? null);
  const { ink, status, read, write, remember, setWriting, leave } = notes;
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [tool, setTool] = useState<Tool>("pen");
  const [style, setStyle] = useState<Record<InkTool, { color: number; size: number }>>({ pen: { color: 0, size: 1 }, marker: { color: 0, size: 1 } });
  const [finger, setFinger] = useState(false);
  /** 目錄打開在第幾個分類；null 是關著。 */
  const [directory, setDirectory] = useState<number | null>(null);
  const [homeTip, setHomeTip] = useState(false);
  const desk = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const volume = useRef<HTMLDivElement>(null);
  const leaf = useRef<HTMLCanvasElement>(null);
  const live = useRef<HTMLCanvasElement>(null);
  const inkFrame = useRef(0);
  /** 透明畫布目前蓋住畫面上的哪一塊正方形。 */
  const liveArea = useRef({ left: 0, top: 0, size: 0 });
  const gesture = useRef<Gesture | null>(null);
  const penAt = useRef(-Infinity);

  const spread = size !== null && size.width >= 700 && size.width / size.height > 1.15;
  const scale = size ? Math.max(0.2, Math.min((size.width - (spread ? 40 : 24)) / (PAGE_WIDTH * (spread ? 2 : 1)), (size.height - 16) / PAGE_HEIGHT)) : 1;
  const sidesOf = (index: number): [number | null, number | null] => spread ? spreadOf(index) : [null, index];
  const visible = sidesOf(page).filter((index) => index !== null && !isCover(index)).map((index) => bookPages[index!].id);
  const canUndo = notes.past.some(({ id }) => visible.includes(id));
  const canRedo = notes.future.some(({ id }) => visible.includes(id));

  /** 從答案翻走之前讀到哪一頁，夾一條書籤，隨時可以翻回去。 */
  const [marked, setMarked] = useState<number | null>(null);
  /** 翻走之後，自己又翻了幾次。翻得夠遠，代表已經在讀別的地方，書籤就收掉。 */
  const strayed = useRef(0);
  const at = useRef(page);
  useEffect(() => { at.current = page; }, [page]);
  const onPage = useCallback((to: number) => {
    if (to !== at.current) strayed.current++;
    showPage(to);
    setMarked((mark) => mark === null || spreadOf(mark)[0] === spreadOf(to)[0] || strayed.current > 4 ? null : mark);
  }, [showPage]);

  const shiftOf = useCallback((index: number) => !spread ? 0 : index === 0 ? -0.25 : index === bookPages.length - 1 ? 0.25 : 0, [spread]);
  const sheetOf = useCallback(({ from, to }: Turn) => {
    const sides = (index: number): [number | null, number | null] => spread ? spreadOf(index) : [null, index];
    const front = sides(Math.min(from, to))[1], back = sides(Math.max(from, to))[0];
    return { front, back, hard: [front, back].some((index) => index !== null && isCover(index)) };
  }, [spread]);
  // 前後各一頁先畫好疊在底下，手指一拖就有東西可以翻。等停下來再換，不和書寫、翻頁搶時間。
  const [near, setNear] = useState(page);
  const upcoming = useCallback(() => ([1, -1] as const).map((direction) => ({ from: near, to: turnFrom(near, direction, spread) })).filter(({ from, to }) => from !== to).map(sheetOf), [near, sheetOf, spread]);
  const busy = useCallback(() => gesture.current !== null, []);
  const turning = usePageTurn({ volume, canvas: leaf, page, spread, scale: size ? scale : 0, onPage, shiftOf, sheetOf, upcoming, inkOf, busy });
  const { turn } = turning;

  function open(to: number) {
    setDirectory(null);
    if (to === page) return;
    if (spread && spreadOf(to)[0] === spreadOf(page)[0]) { turning.finish(); onPage(to); } else turning.flipTo(to);
  }
  function openPassage(to: number) {
    // 連續看好幾個出處，還是記著最一開始讀的那一頁。
    if (spreadOf(to)[0] !== spreadOf(page)[0]) setMarked((mark) => mark ?? page);
    strayed.current = -1;
    open(to);
  }
  const flip = (direction: 1 | -1) => open(turnFrom(page, direction, spread));
  // 書頁裡的目錄按鈕用同一個函式，翻頁時才不必重畫每一頁。
  const latestOpen = useRef(open);
  useEffect(() => { latestOpen.current = open; });
  const openFromPage = useCallback((to: number) => latestOpen.current(to), []);

  useEffect(() => {
    if (turn || near === page) return;
    let timer: ReturnType<typeof setTimeout>;
    const prepare = () => { if (gesture.current) timer = setTimeout(prepare, 200); else setNear(page); };
    timer = setTimeout(prepare, 120);
    return () => clearTimeout(timer);
  }, [near, page, turn]);

  useEffect(() => { rememberPage(bookPages[page].id); }, [page]);

  useEffect(() => {
    const element = stage.current!;
    // 馬上套用新的大小：旁邊的便箋打開時，書要跟著同一格縮放。
    const observer = new ResizeObserver(([entry]) => flushSync(() => setSize({ width: entry.contentRect.width, height: entry.contentRect.height })));
    observer.observe(element);
    // iPadOS 會把觸控筆的快速筆畫當成捲動或選字，touch-action 之外還要擋掉 touchmove。
    const hold = (event: TouchEvent) => { if (event.cancelable) event.preventDefault(); };
    // 連 touchstart 也擋，系統才不會為了判斷連點而漏掉很短的筆畫；書頁上的按鈕除外。
    const holdStart = (event: TouchEvent) => { if (!(event.target as Element).closest("button, a")) hold(event); };
    element.addEventListener("touchmove", hold, { passive: false });
    element.addEventListener("touchstart", holdStart, { passive: false });
    return () => { observer.disconnect(); element.removeEventListener("touchmove", hold); element.removeEventListener("touchstart", holdStart); };
  }, []);

  // 便箋打開或收起時，書從原本的大小平順地縮到新的大小。
  const resizing = useRef<DOMRect | null>(null);
  useLayoutEffect(() => {
    const from = resizing.current, element = volume.current;
    resizing.current = null;
    if (!from || !element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const to = element.getBoundingClientRect();
    if (Math.abs(from.width - to.width) < 1) return;
    element.animate([{ scale: from.height / to.height, translate: `${(from.left + from.right - to.left - to.right) / 2}px ${(from.top + from.bottom - to.top - to.bottom) / 2}px` }, { scale: 1, translate: "0 0" }], { duration: 420, easing: "cubic-bezier(.2,.95,.3,1)" });
  }, [size]);

  useEffect(() => {
    // 只有 iOS／iPadOS 的 Safari 有 standalone；false 代表不是從主畫面開啟。
    // eslint-disable-next-line react-hooks/set-state-in-effect -- depends on the browser, unknown while prerendering.
    try { setHomeTip((navigator as { standalone?: boolean }).standalone === false && !localStorage.getItem("taiyi-book-tip")); } catch { /* 不提示也無妨 */ }
  }, []);

  // Mac 觸控板用兩指左右滑翻頁，並擋住瀏覽器的「上一頁」手勢，免得翻著翻著就離開這本書。
  const latestFlip = useRef(flip);
  useEffect(() => { latestFlip.current = flip; });
  useEffect(() => {
    const element = stage.current!;
    let total = 0, locked = false, last = -Infinity;
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      // 手指離開一下子才算下一次。看事件本身的時間，畫面忙的時候才不會一次翻好幾頁。
      if (event.timeStamp - last > 140) { total = 0; locked = false; }
      last = event.timeStamp;
      total += event.deltaX;
      if (locked || Math.abs(total) < 40) return;
      locked = true;
      latestFlip.current(total > 0 ? 1 : -1);
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, []);

  /** 正在寫的這一筆畫在最上層的透明畫布。畫布只有筆跡周圍那麼大，每一格要更新的範圍很小，寫起來才跟得上。 */
  function paintLive() {
    inkFrame.current = 0;
    const canvas = live.current!;
    const context = canvas.getContext("2d")!;
    const active = gesture.current;
    if (!active || active.kind === "swipe") { context.setTransform(1, 0, 0, 1, 0, 0); context.clearRect(0, 0, canvas.width, canvas.height); return; }
    const { box } = active;
    const zoom = box.width / PAGE_WIDTH;
    const points = active.kind === "erase" ? [active.x, active.y, 0] : active.ahead.length ? [...active.stroke.points, ...active.ahead] : active.stroke.points;
    const area = liveArea.current;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let index = 0; index < points.length; index += 3) {
      minX = Math.min(minX, points[index]); maxX = Math.max(maxX, points[index]);
      minY = Math.min(minY, points[index + 1]); maxY = Math.max(maxY, points[index + 1]);
    }
    // 筆跡加上最粗的筆寬，換算成畫面座標。
    const need = { left: box.left + (minX - 18) * zoom, top: box.top + (minY - 18) * zoom, right: box.left + (maxX + 18) * zoom, bottom: box.top + (maxY + 18) * zoom };
    if (need.left < area.left || need.top < area.top || need.right > area.left + area.size || need.bottom > area.top + area.size) {
      area.size = Math.max(LIVE_SIZE, Math.ceil(Math.max(need.right - need.left, need.bottom - need.top) * 1.7));
      area.left = Math.round((need.left + need.right - area.size) / 2);
      area.top = Math.round((need.top + need.bottom - area.size) / 2);
      const stageBox = stage.current!.getBoundingClientRect();
      canvas.style.transform = `translate(${area.left - stageBox.left}px, ${area.top - stageBox.top}px)`;
    }
    const ratio = Math.min(3, window.devicePixelRatio || 1);
    const pixels = Math.round(area.size * ratio);
    if (canvas.width !== pixels) {
      canvas.width = canvas.height = pixels;
      canvas.style.width = canvas.style.height = `${area.size}px`;
    }
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, pixels, pixels);
    context.setTransform(ratio * zoom, 0, 0, ratio * zoom, (box.left - area.left) * ratio, (box.top - area.top) * ratio);
    if (active.kind === "erase") {
      context.globalCompositeOperation = "source-over";
      context.strokeStyle = "rgba(60,50,35,.55)";
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(active.x, active.y, ERASER, 0, Math.PI * 2);
      context.stroke();
      return;
    }
    context.save();
    context.beginPath();
    context.rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);
    context.clip();
    drawStroke(context, { ...active.stroke, points }, true);
    context.restore();
  }
  const paintSoon = () => { inkFrame.current ||= requestAnimationFrame(paintLive); };

  function begin(event: ReactPointerEvent) {
    const isPen = event.pointerType === "pen";
    if (isPen) penAt.current = event.timeStamp;
    if (event.button !== 0 && !(isPen && event.button === 5)) return;
    let target: Element | null = event.target as Element;
    if (target.closest("button, a")) return;
    const { x: clientX, y: clientY } = { x: event.clientX, y: event.clientY };
    const touches = event.pointerType === "touch" && !finger;
    if (gesture.current?.kind === "swipe") {
      // 第二根手指或筆碰到紙，代表剛才那是手掌：書頁彈回去。
      if (gesture.current.pulling) turning.release(event.timeStamp, false);
      gesture.current = null;
      if (touches) return;
    }
    if (gesture.current) return;
    if (!touches && turning.active.current) {
      // 書頁還在翻就下筆：立刻翻到定位，這一筆才不會漏掉。
      flushSync(turning.finish);
      target = document.elementFromPoint(clientX, clientY);
    }
    const element = target?.closest("[data-page]");
    const id = element?.getAttribute("data-page");
    // 手指在哪裡都能翻頁；筆和滑鼠從書頁外面或封面開始拖，也可以翻。
    if (touches || !element || !id) {
      if (touches && !(event.isPrimary && event.timeStamp - penAt.current > PALM.afterPen && Math.max(event.width, event.height) < PALM.width)) return;
      stage.current!.setPointerCapture(event.pointerId);
      gesture.current = { kind: "swipe", pointer: event.pointerId, x: clientX, y: clientY, at: event.timeStamp, pulling: false, cover: Boolean(target?.closest(".is-cover")) };
      return;
    }
    if (!ink) return;
    stage.current!.setPointerCapture(event.pointerId);
    setWriting(true);
    desk.current!.dataset.writing = "";
    const { left, top, width, height } = element.getBoundingClientRect();
    const box = { left, top, width, height };
    const [x, y] = pagePoint(box, event);
    // 有些觸控筆尾端就是橡皮擦（buttons 32）。
    if (tool === "eraser" || event.buttons & 32) {
      gesture.current = { kind: "erase", pointer: event.pointerId, id, box, before: read(id), x, y };
      erase(gesture.current, x, y);
      paintSoon();
      return;
    }
    const stroke: Stroke = { tool, ...style[tool], points: [] };
    addPoint(stroke, x, y, pressureOf(event.nativeEvent));
    if (liveArea.current.size > LIVE_SIZE * 2) liveArea.current.size = 0;
    gesture.current = { kind: "draw", pointer: event.pointerId, id, box, canvas: element.querySelector("canvas")!, stroke, before: read(id), ahead: [] };
    live.current!.classList.toggle("is-marker", tool === "marker");
    paintSoon();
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

  function pull(event: ReactPointerEvent, active: Extract<Gesture, { kind: "swipe" }>) {
    if (active.pulling) { turning.pull(event.clientX, event.clientY, event.timeStamp); return; }
    const dx = event.clientX - active.x, dy = event.clientY - active.y;
    if (Math.hypot(dx, dy) < SLACK) return;
    if (Math.abs(dx) < Math.abs(dy)) { gesture.current = null; return; }
    const direction = dx < 0 ? 1 : -1;
    // 從手指碰到螢幕的地方和時間算起。甩得很快時，系統會把整段移動合併成一次，只看這一次就不知道有多快。
    const grab = (to: number | null) => turning.grab(active.x - direction * SLACK, active.y, active.at, to);
    const moving = turning.active.current;
    if (moving && (moving.to > moving.from ? 1 : -1) !== direction) grab(null);
    else {
      // 上一頁還在翻、又往同一個方向滑：先翻到定位，再接著翻下一頁。
      if (moving) turning.finish();
      const to = turnFrom(page, direction, spread);
      if (to === page) { gesture.current = null; return; }
      grab(to);
    }
    active.pulling = true;
    turning.pull(event.clientX, event.clientY, event.timeStamp);
  }

  function move(event: ReactPointerEvent) {
    if (event.pointerType === "pen") penAt.current = event.timeStamp;
    const active = gesture.current;
    if (!active || active.pointer !== event.pointerId) return;
    if (active.kind === "swipe") { pull(event, active); return; }
    const { nativeEvent } = event;
    const merged = nativeEvent.getCoalescedEvents?.() ?? [];
    for (const sample of merged.length ? merged : [nativeEvent]) {
      const [x, y] = pagePoint(active.box, sample);
      if (active.kind === "erase") erase(active, x, y);
      else addPoint(active.stroke, x, y, pressureOf(sample, active.stroke.points.at(-1)));
    }
    if (active.kind === "draw") {
      // 瀏覽器會預測筆尖接下來的位置，先畫出來就不會覺得墨水追在筆後面；下一格會換成真的位置，不會存檔。
      active.ahead = [];
      const [lastX, lastY, lastPressure] = active.stroke.points.slice(-3);
      for (const sample of nativeEvent.getPredictedEvents?.() ?? []) {
        const [x, y] = pagePoint(active.box, sample);
        if (Math.hypot(x - lastX, y - lastY) < 26) active.ahead.push(x, y, lastPressure);
      }
    }
    paintSoon();
  }

  const finish = useCallback(() => {
    const active = gesture.current;
    gesture.current = null;
    if (desk.current) delete desk.current.dataset.writing;
    if (!active || active.kind === "swipe") return;
    // 這一筆改畫到書頁上，最上層的畫布下一格清掉，中間不會閃。
    inkFrame.current ||= requestAnimationFrame(() => {
      inkFrame.current = 0;
      const canvas = live.current;
      if (!canvas || gesture.current) return;
      const context = canvas.getContext("2d")!;
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
    });
    const before = active.kind === "erase" ? active.before : read(active.id);
    if (active.kind === "draw") {
      const { canvas, stroke, id } = active;
      const after = [...before, stroke];
      // 書寫途中若剛好併入別台裝置的筆跡，畫布已經重畫過，就交給書頁自己補畫這一筆。
      if (before === active.before && (painted.get(canvas) === before || !before.length)) {
        drawStroke(canvas.getContext("2d")!, stroke);
        painted.set(canvas, after);
      }
      write(id, after);
      if (!before.length) { onStudy(); void navigator.storage?.persist?.().catch(() => false); }
    }
    const after = read(active.id);
    if (after !== before) remember({ id: active.id, before, after });
    setWriting(false);
  }, [onStudy, read, remember, setWriting, write]);

  function end(event: ReactPointerEvent) {
    if (event.pointerType === "pen") penAt.current = event.timeStamp;
    const active = gesture.current;
    if (active?.pointer !== event.pointerId) return;
    if (active.kind !== "swipe") { finish(); return; }
    gesture.current = null;
    const canceled = event.type === "pointercancel";
    if (active.pulling) turning.release(event.timeStamp, !canceled);
    else if (active.cover && !canceled && !turning.active.current) flip(page === 0 ? 1 : -1);
  }

  // 寫到一半切換 App 或鎖定螢幕，也把這一筆留下來。
  useEffect(() => {
    const onLeave = () => { finish(); leave(); };
    const onHide = () => { if (document.hidden) onLeave(); };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onLeave);
    return () => { document.removeEventListener("visibilitychange", onHide); window.removeEventListener("pagehide", onLeave); onLeave(); };
  }, [finish, leave]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (directory !== null || (event.target as Element).closest?.("input, .ask-panel")) return;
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

  // 每一頁在畫面上的角色。同一頁換角色時沿用原本的畫布，翻完不必重畫。
  const roles = new Map<number, string>();
  const give = (index: number | null, role: string) => { if (index !== null) roles.set(index, role); };
  const lower = turn && sidesOf(Math.min(turn.from, turn.to));
  const upper = turn && sidesOf(Math.max(turn.from, turn.to));
  const [left, right] = lower && upper ? [lower[0], upper[1]] : sidesOf(page);
  for (const index of [turnFrom(near, -1, spread), near, turnFrom(near, 1, spread)]) for (const [side, waiting] of sidesOf(index).entries()) give(waiting, `is-waiting ${side ? "at-right" : "at-left"} ${(side ? right : left) === null ? "is-hidden" : ""}`);
  give(left, "is-left-side at-left");
  give(right, "is-right-side at-right");
  if (lower && upper) { give(lower[1], "is-front at-right"); give(upper[0], "is-back at-left"); }
  const slots = [...roles].sort(([a], [b]) => a - b);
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
      <button className="book-button" onClick={() => setFinger(!finger)} aria-pressed={finger} aria-label="用手指書寫" title="用手指書寫（開啟後從書頁外面拖，或用箭頭翻頁）"><Icon name="hand" /></button>
    </header>

    {status === "unsaved" && <div className="book-alert" role="alert"><p>剛才的筆記沒有存進這台裝置，可能是空間不足。先別關閉這一頁。</p><button onClick={() => void notes.retry()}>再存一次</button><button onClick={() => setDirectory(ACCOUNT_TAB)}>先備份</button></div>}
    {status === "unreadable" && <div className="book-alert" role="alert"><p>讀不到這台裝置裡的筆記，所以先暫停書寫，避免蓋掉舊的內容。無痕模式可能無法保存筆記。</p><button onClick={() => void notes.reload()}>再讀一次</button></div>}
    <SignInNotice account={account} className="book-alert" />
    {homeTip && !account.failure && !account.user && !status.startsWith("un") && <div className="book-alert is-tip"><p>開始寫之前，建議先按 Safari 的「分享」→「加入主畫面」，以後都從主畫面打開。只用瀏覽器的話，太久沒開網站，系統可能會清掉筆記。</p><button onClick={dismissTip}>知道了</button></div>}

    <div className="book-desk" ref={desk}>
    <div className="book-stage" ref={stage} onPointerDown={begin} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
      {size && <div ref={volume} className={`book-volume ${spread ? "is-spread" : "is-single"} ${!turn && isCover(page) ? "is-closed" : ""} ${page ? "at-end" : ""} ${left === null ? "no-left" : ""} ${right === null ? "no-right" : ""}`} style={{ "--scale": scale, "--before": progress, "--after": 1 - progress } as CSSProperties}>
        {slots.map(([index, role]) => <div className={`book-slot ${role}`} data-index={index} inert={role.startsWith("is-waiting")} key={index}>
          <Page index={index} strokes={ink?.[bookPages[index].id] ?? blank} scale={scale} onOpen={openFromPage} />
          <i className="book-shade" />
        </div>)}
        {turn && !spread && <div className="book-slot is-back at-left" key="blank"><div className="book-page is-left" /><i className="book-shade" /></div>}
        {/* 正在翻的那張紙，畫成會彎的樣子。 */}
        <canvas className="book-leaf" ref={leaf} aria-hidden="true" />
      </div>}
      {/* 透明畫布，只放正在寫的那一筆，跟著筆尖移動。 */}
      <canvas className="book-live" ref={live} aria-hidden="true" />
    </div>
    {marked !== null && <button className="book-return" onClick={() => open(marked)} aria-label={`翻回原本的第 ${marked} 頁：${bookPages[marked].title}`}><Icon name="back" /><span>回原頁</span><small>{marked}</small></button>}
    <AskPanel place="book" page={bookPages[page].id} onOpen={(passage) => openPassage(pageOf(passage.page))} origin={marked === null ? null : { label: `翻回第 ${marked} 頁 · ${bookPages[marked].title}`, onReturn: () => open(marked) }} onToggle={() => { resizing.current = volume.current?.getBoundingClientRect() ?? null; }} />
    </div>

    <div className="book-foot">
      <button className="book-button" onClick={() => flip(-1)} disabled={turnFrom(page, -1, spread) === page} aria-label="上一頁">←</button>
      <input type="range" min={0} max={bookPages.length - 1} value={page} onChange={(event) => { turning.finish(); onPage(Number(event.target.value)); }} aria-label="翻到第幾頁" aria-valuetext={`${bookPages[page].title}，第 ${page} 頁`} />
      <p><b>{bookPages[page].title}</b><span>{isCover(page) ? "" : `第 ${numbers} 頁`}</span></p>
      <button className="book-status" onClick={() => setDirectory(ACCOUNT_TAB)}><span role="status">{statusText}</span></button>
      <button className="book-button" onClick={() => flip(1)} disabled={turnFrom(page, 1, spread) === page} aria-label="下一頁">→</button>
    </div>

    {directory !== null && <Directory account={account} sync={signedOut ? "signed-out" : notes.sync} onSync={notes.syncNow} start={directory} page={page} ink={ink} onOpen={(to) => { setMarked(null); open(to); }} onClose={() => setDirectory(null)} onRestore={(incoming) => { const changed = mergeInk(ink ?? {}, incoming); for (const [id, strokes] of Object.entries(changed)) write(id, strokes); return Object.keys(changed).length; }} />}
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
const directoryTabs = ["十八課", "六十四卦", "易學知識", "我的筆記", "帳號與備份"];
const ACCOUNT_TAB = 4;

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
    <nav aria-label="目錄分類" style={{ "--at": tab, "--of": directoryTabs.length } as CSSProperties}>{directoryTabs.map((name, index) => <button aria-pressed={tab === index} onClick={() => setTab(index)} key={name}>{name}</button>)}</nav>
    {tab === 0 && <ol className="directory-lessons">{beginnerLessons.map(({ title }, index) => <li key={title}><button aria-current={current.kind === "lesson" && current.lesson === index + 1 ? "true" : undefined} onClick={() => onOpen(lessonPage(index + 1))}><i>{index + 1}</i>{title}</button></li>)}</ol>}
    {tab === 1 && <ol className="directory-hexagrams">{hexagrams.map(({ number, name }) => <li key={number}><button aria-current={current.kind === "hexagram" && current.hexagram === number ? "true" : undefined} onClick={() => onOpen(hexagramPage(number))}><i>{number}</i>{name}</button></li>)}</ol>}
    {tab === 2 && <ol className="directory-lessons">{topics.map(({ title }, index) => <li key={title}><button aria-current={current.kind === "topic" && current.topic === index + 1 ? "true" : undefined} onClick={() => onOpen(topicPage(index + 1))}><i>{index + 1}</i>{title}</button></li>)}{[["order", "序卦傳：六十四卦為什麼這樣排"], ["contrast", "雜卦傳：兩卦一組，一句話對比"]].map(([kind, title], index) => <li key={kind}><button aria-current={current.kind === kind ? "true" : undefined} onClick={() => onOpen(pageOf(`${kind}-1`))}><i>{topics.length + index + 1}</i>{title}</button></li>)}</ol>}
    {tab === 3 && (written.length ? <ol className="directory-notes">{written.map(({ id, title, index }) => <li key={id}><button onClick={() => onOpen(index)}><span className="directory-thumb"><InkCanvas strokes={ink![id]} scale={0.2} /></span><b>{title}</b><small>第 {index} 頁</small></button></li>)}</ol> : <p>還沒有筆記。在任何一頁寫下第一筆，就會出現在這裡。</p>)}
    {tab === ACCOUNT_TAB && <div className="directory-backup">
      {account.enabled && !account.user && <><h3>帳號</h3><p>登入後，筆記和課程進度會跟著帳號走，換一台平板也看得到。{written.length > 0 && `這台裝置上已經寫的 ${written.length} 頁，會一起放進你的帳號。`}</p><button className="primary-button" onClick={() => void act(account.signIn)} disabled={busy}>使用 Google 登入</button></>}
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
