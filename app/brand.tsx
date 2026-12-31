import type { CSSProperties } from "react";
import { brush } from "./brush";

const dot = <path className="wordmark-dot" d={brush.dot.outline} transform={`translate(${brush.dot.x})`} />;
const outlines = <g fill="currentColor">{brush.letters.map(({ x, outline }) => <path d={outline} transform={`translate(${x})`} key={x} />)}</g>;

/** 文字標誌，書法字。顏色跟著文字走，只有「思」的最後一筆，心上那一點，固定是朱紅。 */
export function Wordmark() {
  return <svg className="wordmark" viewBox={brush.viewBox} role="img" aria-label="有點易思">{outlines}{dot}</svg>;
}

/** 每一筆寫多久：短的也要看得到，長的不拖。字與字之間提筆停一下。單位是秒。 */
const START = 0.35, LIFT = 0.1;
const timing = (() => {
  let at = START;
  return brush.letters.map(({ strokes }) => {
    const times = strokes.map(({ length }) => { const lasts = 0.035 + length * 0.000085, begins = at; at += lasts; return { begins, lasts }; });
    at += LIFT;
    return times;
  });
})();
const last = timing[timing.length - 1].at(-1)!;
export const WRITING_SECONDS = last.begins + last.lasts;
const moment = (begins: number, lasts?: number) => ({ "--at": `${begins.toFixed(2)}s`, ...lasts ? { "--for": `${lasts.toFixed(2)}s` } : {} }) as CSSProperties;

/** 照筆順寫出「有點易思」。全部用 CSS 播放，網頁一出現就開始寫，不必等程式載入；開啟「減少動態效果」的人直接看到寫好的字。 */
export function WritingMark() {
  return <svg className="wordmark is-writing" viewBox={brush.viewBox} role="img" aria-label="有點易思" style={moment(WRITING_SECONDS)}>
    <defs>
      {brush.letters.map(({ outline, strokes }, letter) => <g key={letter}>
        <clipPath id={`brush-${letter}`}><path d={outline} /></clipPath>
        {strokes.map(({ area }, index) => <clipPath id={`brush-${letter}-${index}`} key={index}><path d={area} /></clipPath>)}
      </g>)}
      <clipPath id="brush-dot"><path d={brush.dot.outline} /></clipPath>
    </defs>
    {brush.letters.map(({ x, strokes }, letter) => strokes.map(({ path, width }, index) => {
      const isDot = letter === brush.letters.length - 1 && index === strokes.length - 1, { begins, lasts } = timing[letter][index];
      return <g transform={`translate(${x})`} clipPath={`url(#brush-${isDot ? "dot" : letter})`} key={`${letter}-${index}`}>
        <path className={`brush-stroke ${isDot ? "is-dot" : ""}`} d={path} clipPath={`url(#brush-${letter}-${index})`} strokeWidth={width} pathLength={1} style={moment(begins, lasts)} />
      </g>;
    }))}
    <circle className="brush-ripple" cx={brush.dot.x + brush.dot.center[0]} cy={brush.dot.center[1]} r={150} />
    <g className="brush-done">{outlines}{dot}</g>
  </svg>;
}

/** 圖形標誌的檔案都在 public/brand，由 scripts/build-logo.mjs 產生。logo 會動，其餘不會。 */
export function Emblem({ kind, size }: { kind: "logo" | "logo-still" | "mark"; size: number }) {
  // eslint-disable-next-line @next/next/no-img-element -- SVG 不需要縮圖服務，而且要保留裡面的動畫。
  const image = <img className={`emblem is-${kind}`} src={`/brand/${kind}.svg`} width={size} height={size} alt="" draggable={false} />;
  // 開啟「減少動態效果」的人看到靜止的版本。
  return kind === "logo" ? <picture><source media="(prefers-reduced-motion: reduce)" srcSet="/brand/logo-still.svg" />{image}</picture> : image;
}
