import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { createLeaf, type Leaf } from "./leaf";
import { PAGE_RATIO, flat, seenEdge, turnedFor, type Bend } from "./page-bend";
import { dragSpan, easeTo, fingerSpeed, flightBend, heldBend, progressAt, restingAt, settlesForward, springStep, turnedAt, type Hold } from "./page-turn";

export type Turn = { from: number; to: number };
/** 正在翻的那張紙：正面是哪一頁、背面是哪一頁。hard 是封面，不會彎。 */
export type Sheet = { front: number | null; back: number | null; hard: boolean };
type Motion = {
  bend: Bend;
  /** 這張紙會彎，用 WebGL 畫；封面和不支援的瀏覽器則是整片轉過去。 */
  soft: boolean;
  speed: number;
  /** 放手之後要去的位置；null 是還在手指上。 */
  goal: 0 | 1 | null;
  stiffness: number;
  /** 不是用手拖，是按按鈕翻的：前半段由看不見的手拉著外緣。 */
  led: boolean;
  frame: number;
  last: number;
  /** 這一次翻頁有幾格明顯來不及畫。 */
  late: number;
};
type Options = {
  volume: RefObject<HTMLDivElement | null>;
  canvas: RefObject<HTMLCanvasElement | null>;
  page: number;
  spread: boolean;
  /** 書頁的大小；改變時要重新準備圖。 */
  scale: number;
  onPage: (index: number) => void;
  /** 書闔著的時候要把封面擺到中間：回傳這一頁攤開時書要位移幾分之幾。 */
  shiftOf: (page: number) => number;
  sheetOf: (turn: Turn) => Sheet;
  /** 往前、往後翻各會用到哪一張紙，先畫好備用。 */
  upcoming: () => Sheet[];
  /** 這一頁的筆跡畫布；沒寫過就是 null。 */
  inkOf: (page: HTMLElement) => HTMLCanvasElement | null;
  /** 正在寫字或拖頁時，不要在旁邊準備圖。 */
  busy: () => boolean;
};

const isForward = ({ from, to }: Turn) => to > from;
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** 紙翻起來會比書大一圈，畫布要留邊。 */
const MARGIN = 0.17;

/** 手指拖著翻頁，放手後接著翻完或彈回去。每一格只改書頁的形狀，不重新排版，也不經過 React。 */
export function usePageTurn({ volume, canvas, page, spread, scale, onPage, shiftOf, sheetOf, upcoming, inkOf, busy }: Options) {
  const [turn, setTurn] = useState<Turn | null>(null);
  const current = useRef<Turn | null>(null);
  const leaf = useRef<Leaf | null>(null);
  const motion = useRef<Motion>({ bend: flat(0), soft: false, speed: 0, goal: null, stiffness: 0, led: false, frame: 0, last: 0, late: 0 });
  const drag = useRef<Hold & { fromX: number; fromY: number; fromProgress: number; reach: number; width: number; samples: { x: number; at: number }[] }>({ progress: 0, way: 1, pace: 0, up: 0, grip: 0, fromX: 0, fromY: 0, fromProgress: 0, reach: 1, width: 1, samples: [] });
  const parts = useRef<Record<string, HTMLElement | null>>({});
  /** 一次一頁時，紙最右邊到哪裡。 */
  const farthest = useRef(Infinity);

  const place = useCallback(() => {
    const { bend } = motion.current;
    // 翻到一半繪圖資源被系統收回，就改用整片轉的翻法接著翻完。
    if (motion.current.soft && !leaf.current?.ready) {
      motion.current.soft = false;
      // 資源被收回的畫布是一整片白，要馬上藏起來。
      if (canvas.current) canvas.current.style.display = "";
    }
    const { soft } = motion.current;
    const { turned } = bend;
    const { front, back, frontShade, backShade, leftShade, rightShade } = parts.current;
    const set = (element: HTMLElement | null | undefined, property: "transform" | "opacity" | "visibility", value: string) => { if (element) element.style[property] = value; };
    if (soft) {
      set(front, "visibility", "hidden");
      set(back, "visibility", "hidden");
      if (leaf.current && parts.current.root) farthest.current = leaf.current.draw(bend);
      // 旁邊有空位時，紙翻過去會停在桌上看得見的地方，讓它慢慢淡掉。
      if (!spread) set(canvas.current, "opacity", Math.min(1, Math.max(0, (0.95 - turned) / 0.3)).toFixed(3));
    } else {
      const lift = Math.sin(Math.PI * turned);
      // 過了一半就換另一面。不靠 backface-visibility，有些瀏覽器會把畫布的背面也畫出來。
      set(front, "visibility", turned < 0.5 ? "" : "hidden");
      set(back, "visibility", turned < 0.5 ? "hidden" : "");
      set(front, "transform", `rotateY(${(-180 * turned).toFixed(2)}deg)`);
      set(back, "transform", `rotateY(${(180 - 180 * turned).toFixed(2)}deg)`);
      set(frontShade, "opacity", (lift * 0.55).toFixed(3));
      set(backShade, "opacity", (lift * 0.4).toFixed(3));
      // 立起來的書頁在底下那一頁投下影子，翻過去就散掉。
      set(rightShade, "opacity", (Math.max(0, Math.cos(Math.PI * turned)) * 0.5).toFixed(3));
      set(leftShade, "opacity", (Math.max(0, -Math.cos(Math.PI * turned)) * 0.5).toFixed(3));
    }
    const active = current.current;
    if (active && volume.current) {
      const low = shiftOf(Math.min(active.from, active.to)), high = shiftOf(Math.max(active.from, active.to));
      set(volume.current, "transform", low || high ? `translateX(${((low + (high - low) * turned) * 100).toFixed(2)}%)` : "");
    }
  }, [canvas, shiftOf, spread, volume]);

  const end = useCallback(() => {
    cancelAnimationFrame(motion.current.frame);
    motion.current.frame = 0;
    if (motion.current.late > 4) leaf.current?.slower();
    motion.current.late = 0;
    current.current = null;
    setTurn(null);
  }, []);

  /** 還沒翻完也直接翻到定位，讓使用者馬上可以寫字或翻下一頁。 */
  const finish = end;

  const tick = useCallback(function run(now: number) {
    const state = motion.current;
    state.frame = 0;
    if (!current.current) return;
    if (state.soft && state.last && now - state.last > 110) state.late++;
    const seconds = state.last ? Math.min(0.05, (now - state.last) / 1000) : 1 / 60;
    state.last = now;
    if (state.goal === null) {
      // 還在手指上：外緣跟著手指，彎的樣子慢慢變成這個拖法該有的樣子。
      const { samples, width } = drag.current;
      drag.current.pace = Math.abs(fingerSpeed(samples, now)) / width;
      const moving = easeTo(state.bend, heldBend(drag.current), seconds, 0.09);
      state.bend.turned = state.soft ? turnedFor(1 - 2 * drag.current.progress, state.bend.curl) : turnedAt(drag.current.progress);
      place();
      if (moving) state.frame = requestAnimationFrame(run); else state.last = 0;
      return;
    }
    let done = false;
    [state.bend.turned, state.speed, done] = springStep(state.bend.turned, state.speed, state.goal, seconds, state.stiffness, state.goal && !spread && !state.soft ? 0.52 : state.goal);
    easeTo(state.bend, flightBend(state.bend.turned, state.speed, state.goal, state.led), seconds, 0.11);
    place();
    if (state.soft && !spread && state.goal && farthest.current <= 0) done = true;
    if (done) end(); else state.frame = requestAnimationFrame(run);
  }, [end, place, spread]);

  const wake = useCallback(() => { motion.current.frame ||= requestAnimationFrame(tick); }, [tick]);

  const settle = useCallback((goal: 0 | 1, stiffness: number, led = false) => {
    if (still()) { end(); return; }
    Object.assign(motion.current, { goal, stiffness, led, last: 0 });
    wake();
  }, [end, wake]);

  /** grip 是抓在哪個高度，沒有就當成捏著右下角。 */
  const start = useCallback((next: Turn, grip = PAGE_RATIO * 0.82) => {
    cancelAnimationFrame(motion.current.frame);
    const forward = isForward(next);
    const soft = Boolean(leaf.current?.ready) && !sheetOf(next).hard;
    const bend = soft ? { turned: 0, ...heldBend({ progress: 0, way: forward ? 1 : -1, pace: 0, up: 0, grip }) } : flat(0);
    const resting = restingAt(forward, spread);
    bend.turned = soft && resting === 0.5 ? turnedFor(0, bend.curl) : resting;
    Object.assign(motion.current, { bend, soft, speed: 0, goal: null, led: false, frame: 0, last: 0, late: 0 });
    farthest.current = Infinity;
    current.current = next;
    setTurn(next);
  }, [sheetOf, spread]);

  /** 按鈕、鍵盤與目錄：自己翻過去。 */
  const flipTo = useCallback((to: number) => {
    const next = { from: page, to };
    if (still()) end(); else {
      start(next);
      settle(isForward(next) ? 1 : 0, 60, true);
    }
    onPage(to);
  }, [end, onPage, page, settle, start]);

  /** x、y 是手指在畫面上的位置，at 是手指移到那裡的時間（不是處理到的時間，畫面忙的時候會差很多）。to 給 null 代表抓住正在翻的那一頁。 */
  const grab = useCallback((x: number, y: number, at: number, to: number | null) => {
    const box = volume.current?.getBoundingClientRect();
    if (!box) return;
    const width = spread ? box.width / 2 : box.width;
    const spine = spread ? box.left + width : box.left;
    const grip = Math.min(PAGE_RATIO, Math.max(0, (y - box.top) / width));
    if (to !== null) start({ from: page, to }, grip);
    const active = current.current;
    if (!active) return;
    const { bend, soft } = motion.current;
    const fromProgress = to !== null ? restingAt(isForward(active), spread) : soft ? (1 - seenEdge(bend.turned, bend.curl)) / 2 : progressAt(bend.turned);
    const way = to !== null ? isForward(active) ? 1 : -1 : Math.min(1, Math.max(-1, bend.curl));
    Object.assign(motion.current, { goal: null, speed: 0, last: 0 });
    drag.current = { progress: fromProgress, way, pace: 0, up: 0, grip, fromX: x, fromY: y, fromProgress, width, reach: width * dragSpan((x - spine) / width, isForward(active), spread), samples: [{ x, at }] };
    wake();
  }, [page, spread, start, volume, wake]);

  const pull = useCallback((x: number, y: number, at: number) => {
    const held = drag.current;
    const { samples, width } = held;
    // 往回拖要拖一小段，紙才會彎向另一邊，手抖一下不算。
    held.way = Math.min(1, Math.max(-1, held.way + (samples.at(-1)!.x - x) / (width * 0.11)));
    held.up = (held.fromY - y) / (width * PAGE_RATIO);
    held.progress = Math.min(1, Math.max(0, held.fromProgress + (held.fromX - x) / held.reach));
    samples.push({ x, at });
    if (samples.length > 40) samples.shift();
    wake();
  }, [wake]);

  /** 放手。keep 為 false 時一律彈回原來那一頁。 */
  const release = useCallback((at: number, keep = true) => {
    const active = current.current;
    const state = motion.current;
    if (!active || state.goal !== null) return;
    const forward = isForward(active);
    const { progress, reach, samples } = drag.current;
    const speed = keep ? fingerSpeed(samples, at) : 0;
    const left = keep ? settlesForward(progress, speed, forward, spread) : !forward;
    // 換算成翻轉的速度，放手後接著同一個勢頭走。
    const turnedTo = (value: number) => state.soft ? turnedFor(1 - 2 * value, state.bend.curl) : turnedAt(value);
    const before = Math.max(0, progress - 0.01), after = Math.min(1, progress + 0.01);
    state.speed = Math.max(-6, Math.min(6, -speed / reach * (turnedTo(after) - turnedTo(before)) / (after - before)));
    onPage(left === forward ? active.to : active.from);
    settle(left ? 1 : 0, 120);
  }, [onPage, settle, spread]);

  useLayoutEffect(() => {
    const root = volume.current, sheet = canvas.current;
    if (!turn || !root) return;
    const find = (selector: string) => root.querySelector<HTMLElement>(selector);
    const front = find(".is-front"), back = find(".is-back");
    const state = motion.current;
    if (state.soft) {
      const pages = [front, back].map((slot) => slot?.querySelector<HTMLElement>(".book-page[data-page]") ?? null);
      const box = root.getBoundingClientRect();
      const width = spread ? box.width / 2 : box.width;
      const gap = spread ? 1 + MARGIN : (box.left - root.parentElement!.getBoundingClientRect().left) / width;
      const view = { left: -gap, right: 1 + MARGIN, top: -MARGIN, bottom: PAGE_RATIO + MARGIN, eye: spread ? 0 : 0.5, width };
      const [recto, verso] = pages.map((element) => ({ page: element, ink: element && inkOf(element) }));
      state.soft = Boolean(sheet && leaf.current?.hold(recto, verso, scale * leaf.current.sharpness(), view));
      if (state.soft && sheet) Object.assign(sheet.style, { display: "block", left: `${((spread ? 1 : 0) + view.left) * width}px`, top: `${view.top * width}px`, width: `${(view.right - view.left) * width}px`, height: `${(view.bottom - view.top) * width}px` });
      else Object.assign(state.bend, { ...flat(state.bend.turned) });
    }
    parts.current = {
      root, front, back, frontShade: find(".is-front > .book-shade"), backShade: find(".is-back > .book-shade"),
      leftShade: find(".is-left-side > .book-shade"), rightShade: find(".is-right-side > .book-shade"),
    };
    const touched = Object.values(parts.current);
    place();
    return () => {
      parts.current = {};
      if (sheet) Object.assign(sheet.style, { display: "", opacity: "" });
      for (const element of touched) if (element) { element.style.transform = ""; element.style.opacity = ""; element.style.visibility = ""; }
    };
  }, [canvas, inkOf, place, scale, spread, turn, volume]);

  const mounted = scale > 0;
  useEffect(() => {
    if (!mounted || !canvas.current) return;
    const made = leaf.current = createLeaf(canvas.current, () => { if (current.current) place(); });
    return () => { made.dispose(); leaf.current = null; };
  }, [canvas, mounted, place]);

  // 停下來之後，趁空檔把前後兩張紙先畫好，一次只畫一頁，手指一拖就能馬上翻。
  useEffect(() => {
    if (turn || !mounted) return;
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      const root = volume.current, made = leaf.current;
      if (!root || !made?.ready) return;
      if (busy() || document.fonts.status === "loading") { timer = setTimeout(next, 200); return; }
      const ratio = scale * made.sharpness();
      const pages = upcoming().filter(({ hard }) => !hard).flatMap(({ front, back }) => [front, back]).map((index) => index === null ? null : root.querySelector<HTMLElement>(`[data-index="${index}"] > .book-page[data-page]`));
      const missing = pages.find((element) => element && !made.has(element, ratio));
      if (!missing) return;
      made.prepare(missing, ratio);
      timer = setTimeout(next, 30);
    };
    const again = () => { leaf.current?.forget(); clearTimeout(timer); timer = setTimeout(next, 60); };
    timer = setTimeout(next, 90);
    document.fonts.addEventListener("loadingdone", again);
    return () => { clearTimeout(timer); document.fonts.removeEventListener("loadingdone", again); };
  }, [busy, mounted, scale, turn, upcoming, volume]);

  useEffect(() => () => cancelAnimationFrame(motion.current.frame), []);

  return { turn, active: current, motion, flipTo, grab, pull, release, finish };
}
