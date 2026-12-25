import { hexagrams, trigrams } from "./content";
import type { LessonFigure } from "./beginner-lessons";

export const lineNames = ["初", "二", "三", "四", "五", "上"];

/** 由下往上的卦畫，例如屯卦是 100010。 */
export function codeOf(number: number) {
  const { upper, lower } = hexagrams[number - 1];
  return [lower, upper].map((name) => trigrams.find((item) => item.name === name)?.code ?? "").join("");
}

type GuaProps = { code: string; hot?: number[]; drawn?: number; label?: string };

/** 自己畫卦，不依賴 Unicode 卦符，因為部分手機沒有這些字。 */
export function Gua({ code, hot = [], drawn = 6, label }: GuaProps) {
  const height = code.length * 12 - 4;
  return <svg className="gua" viewBox={`0 0 60 ${height}`} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
    {[...code].map((value, index) => {
      const y = height - 8 - index * 12;
      const tone = `${hot.includes(index + 1) ? "hot" : ""} ${index >= drawn ? "undrawn" : ""}`;
      return value === "1"
        ? <rect className={tone} x="0" y={y} width="60" height="8" rx="1" key={index} />
        : <g className={tone} key={index}><rect x="0" y={y} width="26" height="8" rx="1" /><rect x="34" y={y} width="26" height="8" rx="1" /></g>;
    })}
  </svg>;
}

const compassOrder = ["乾", "坎", "艮", "兌", "", "震", "坤", "離", "巽"];

export function Figure({ figure }: { figure: LessonFigure }) {
  if ("flow" in figure) return <ol className="figure-flow">{figure.flow.map((item) => <li key={item}>{item}</li>)}</ol>;
  if ("compass" in figure) return <div className="figure-compass">{compassOrder.map((name) => {
    const item = trigrams.find((trigram) => trigram.name === name);
    return item ? <div key={name}><Gua code={item.code} /><b>{item.nature.split("／")[0]}</b><small>{item.direction}</small></div> : <div key="center"><small>上北下南</small></div>;
  })}</div>;
  return <div className={`figure-row count-${figure.items.length}`}>{figure.items.map((item) => <figure key={item.label}><Gua code={item.code} hot={item.hot} /><figcaption>{item.label}</figcaption></figure>)}</div>;
}
