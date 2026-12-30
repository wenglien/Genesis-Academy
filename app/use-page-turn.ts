import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { dragSpan, fingerSpeed, progressAt, restingAt, settlesForward, springStep, turnedAt } from "./page-turn";

export type Turn = { from: number; to: number };
type Motion = {
  turned: number;
  speed: number;
  /** 放手之後要去的位置；null 是還在手指上。 */
  goal: 0 | 1 | null;
  stiffness: number;
  frame: number;
  last: number;
};
type Options = {
  volume: RefObject<HTMLDivElement | null>;
  page: number;
  spread: boolean;
  onPage: (index: number) => void;
  /** 書闔著的時候要把封面擺到中間：回傳這一頁攤開時書要位移幾分之幾。 */
  shiftOf: (page: number) => number;
};

const isForward = ({ from, to }: Turn) => to > from;

/** 手指拖著翻頁，放手後接著翻完或彈回去。每一格只改兩張書頁的角度，不重新排版，也不經過 React。 */
export function usePageTurn({ volume, page, spread, onPage, shiftOf }: Options) {
  const [turn, setTurn] = useState<Turn | null>(null);
  const current = useRef<Turn | null>(null);
  const motion = useRef<Motion>({ turned: 0, speed: 0, goal: null, stiffness: 0, frame: 0, last: 0 });
  const drag = useRef({ x: 0, progress: 0, reach: 1, samples: [] as { x: number; at: number }[] });
  const parts = useRef<Record<string, HTMLElement | null>>({});

  const place = useCallback(() => {
    const { turned } = motion.current;
    const { front, back, frontShade, backShade, leftShade, rightShade } = parts.current;
    const lift = Math.sin(Math.PI * turned);
    const set = (element: HTMLElement | null | undefined, property: "transform" | "opacity" | "visibility", value: string) => { if (element) element.style[property] = value; };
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
    const active = current.current;
    if (active && volume.current) {
      const low = shiftOf(Math.min(active.from, active.to)), high = shiftOf(Math.max(active.from, active.to));
      set(volume.current, "transform", low || high ? `translateX(${((low + (high - low) * turned) * 100).toFixed(2)}%)` : "");
    }
  }, [shiftOf, volume]);

  const end = useCallback(() => {
    cancelAnimationFrame(motion.current.frame);
    motion.current.frame = 0;
    current.current = null;
    setTurn(null);
  }, []);

  /** 還沒翻完也直接翻到定位，讓使用者馬上可以寫字或翻下一頁。 */
  const finish = end;

  const tick = useCallback(function run(now: number) {
    const state = motion.current;
    state.frame = 0;
    if (state.goal === null || !current.current) { place(); return; }
    let done = false;
    [state.turned, state.speed, done] = springStep(state.turned, state.speed, state.goal, state.last ? (now - state.last) / 1000 : 1 / 60, state.stiffness, state.goal && !spread ? 0.52 : state.goal);
    state.last = now;
    place();
    if (done) end(); else state.frame = requestAnimationFrame(run);
  }, [end, place, spread]);

  const wake = useCallback(() => { motion.current.frame ||= requestAnimationFrame(tick); }, [tick]);

  const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const settle = useCallback((goal: 0 | 1, stiffness: number) => {
    if (still()) { end(); return; }
    Object.assign(motion.current, { goal, stiffness, last: 0 });
    wake();
  }, [end, wake]);

  const start = useCallback((next: Turn) => {
    cancelAnimationFrame(motion.current.frame);
    Object.assign(motion.current, { turned: restingAt(isForward(next), spread), speed: 0, goal: null, frame: 0, last: 0 });
    current.current = next;
    setTurn(next);
  }, [spread]);

  /** 按鈕、鍵盤與目錄：自己翻過去。 */
  const flipTo = useCallback((to: number) => {
    const next = { from: page, to };
    if (still()) end(); else {
      start(next);
      settle(isForward(next) ? 1 : 0, 95);
    }
    onPage(to);
  }, [end, onPage, page, settle, start]);

  /** x 是手指在畫面上的位置。to 給 null 代表抓住正在翻的那一頁。 */
  const grab = useCallback((x: number, to: number | null) => {
    if (to !== null) start({ from: page, to });
    const active = current.current;
    const box = volume.current?.getBoundingClientRect();
    if (!active || !box) return;
    const width = spread ? box.width / 2 : box.width;
    const spine = spread ? box.left + width : box.left;
    Object.assign(motion.current, { goal: null, speed: 0 });
    drag.current = { x, progress: progressAt(motion.current.turned), reach: width * dragSpan((x - spine) / width, isForward(active), spread), samples: [{ x, at: performance.now() }] };
  }, [page, spread, start, volume]);

  const pull = useCallback((x: number) => {
    const { samples, ...from } = drag.current;
    motion.current.turned = turnedAt(from.progress + (from.x - x) / from.reach);
    samples.push({ x, at: performance.now() });
    if (samples.length > 40) samples.shift();
    wake();
  }, [wake]);

  /** 放手。keep 為 false 時一律彈回原來那一頁。 */
  const release = useCallback((keep = true) => {
    const active = current.current;
    if (!active || motion.current.goal !== null) return;
    const forward = isForward(active);
    const { turned } = motion.current;
    const progress = progressAt(turned);
    const speed = keep ? fingerSpeed(drag.current.samples, performance.now()) : 0;
    const left = keep ? settlesForward(progress, speed, forward, spread) : !forward;
    // 換算成翻轉的速度，放手後接著同一個勢頭走。
    motion.current.speed = Math.max(-6, Math.min(6, -speed / drag.current.reach / (Math.PI * Math.sqrt(Math.max(0.02, progress * (1 - progress))))));
    onPage(left === forward ? active.to : active.from);
    settle(left ? 1 : 0, 150);
  }, [onPage, settle, spread]);

  useLayoutEffect(() => {
    const root = volume.current;
    if (!turn || !root) return;
    const find = (selector: string) => root.querySelector<HTMLElement>(selector);
    parts.current = {
      front: find(".is-front"), back: find(".is-back"), frontShade: find(".is-front > .book-shade"), backShade: find(".is-back > .book-shade"),
      leftShade: find(".is-left-side > .book-shade"), rightShade: find(".is-right-side > .book-shade"),
    };
    const touched = [...Object.values(parts.current), root];
    place();
    return () => {
      parts.current = {};
      for (const element of touched) if (element) { element.style.transform = ""; element.style.opacity = ""; element.style.visibility = ""; }
    };
  }, [place, turn, volume]);

  useEffect(() => () => cancelAnimationFrame(motion.current.frame), []);

  return { turn, active: current, motion, flipTo, grab, pull, release, finish };
}
