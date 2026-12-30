import { wordmark } from "./wordmark.mjs";

/** 文字標誌。顏色跟著文字走，只有「心」上那一點固定是朱紅。 */
export function Wordmark() {
  return <svg className="wordmark" viewBox={wordmark.viewBox} role="img" aria-label="有點易思">
    <g fill="currentColor">{wordmark.strokes.map(([x, path]) => <path d={String(path)} transform={`translate(${x}) scale(1 -1)`} key={`${x}${String(path).slice(0, 24)}`} />)}</g>
    <path className="wordmark-dot" d={String(wordmark.dot[1])} transform={`translate(${wordmark.dot[0]}) scale(1 -1)`} />
  </svg>;
}

/** 圖形標誌的檔案都在 public/brand，由 scripts/build-logo.mjs 產生。logo 會動，其餘不會。 */
export function Emblem({ kind, size }: { kind: "logo" | "logo-still" | "mark"; size: number }) {
  // eslint-disable-next-line @next/next/no-img-element -- SVG 不需要縮圖服務，而且要保留裡面的動畫。
  const image = <img className={`emblem is-${kind}`} src={`/brand/${kind}.svg`} width={size} height={size} alt="" draggable={false} />;
  // 開啟「減少動態效果」的人看到靜止的版本。
  return kind === "logo" ? <picture><source media="(prefers-reduced-motion: reduce)" srcSet="/brand/logo-still.svg" />{image}</picture> : image;
}
