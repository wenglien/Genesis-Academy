import type { ReactNode } from "react";
import { hexagrams, trigrams } from "./content";
import { Gua, codeOf } from "./gua";

const ink = "#17231f", pine = "#334c42", moss = "#68796e", mist = "#b9cbc1", red = "#a33a2b", gold = "#aa8655", sand = "#cdbd9c";
const waves = (y: number) => `M-10 ${y}q12.500-9 25 0t25 0 25 0 25 0 25 0 25 0 25 0 25 0 25 0 25 0 25 0 25 0`;

/** 八種自然景象，各畫在 240×80 的橫幅裡。 */
const scenes: Record<string, ReactNode> = {
  乾: <><g fill="none" stroke={pine} strokeWidth="1.600">{[24, 42, 60, 78, 96, 114].map((r, i) => <circle cx="120" cy="88" r={r} opacity={1 - i * .14} key={r} />)}</g><g fill={gold}><circle cx="42" cy="18" r="2.500" /><circle cx="66" cy="34" r="1.800" /><circle cx="196" cy="16" r="2.500" /><circle cx="214" cy="38" r="1.800" /><circle cx="172" cy="28" r="1.800" /></g></>,
  坤: <><path d="M0 26q60-12 120-2t120-4v60H0z" fill={sand} opacity=".6" /><path d="M0 44q70-12 130-2t110-2v40H0z" fill={sand} /><path d="M0 62q60-8 120-2t120-2v22H0z" fill={gold} opacity=".75" /><g stroke="#8a6b40" strokeWidth="1.400" opacity=".7"><path d="M112 63 84 80M122 63l0 17M132 63l30 17M100 62 44 80M146 62l56 18" /></g></>,
  震: <><g fill={moss}><circle cx="78" cy="27" r="15" /><circle cx="102" cy="18" r="18" /><circle cx="132" cy="19" r="17" /><circle cx="158" cy="28" r="14" /><rect x="63" y="25" width="109" height="17" rx="8.500" /></g><path d="M126 34 104 58h15l-9 22 32-31h-16l11-15z" fill={red} /><g stroke={moss} strokeWidth="1.800" strokeLinecap="round"><path d="M80 52l-6 11M94 54l-5 9M156 52l-6 11M170 50l-6 11" /></g></>,
  巽: <><g fill="none" stroke={pine} strokeWidth="2.400" strokeLinecap="round"><path d="M18 26h122a10 10 0 1 0-10-10" /><path d="M46 42h142a11 11 0 1 1-11 11" opacity=".75" /><path d="M22 58h92a8 8 0 1 1-8 8" opacity=".5" /></g><g fill={red}><path d="M196 22q10-9 20-3-8 9-20 3z" /><path d="M150 66q8-8 17-3-7 8-17 3z" opacity=".8" /></g><path d="M28 42q8-7 15-2-7 7-15 2z" fill={gold} /></>,
  坎: <><rect y="22" width="240" height="58" fill={mist} opacity=".55" /><g fill="none" strokeLinecap="round"><path d={waves(24)} stroke={pine} strokeWidth="2.600" /><path d={waves(40)} stroke={pine} strokeWidth="2" opacity=".75" transform="translate(-12 0)" /><path d={waves(56)} stroke={pine} strokeWidth="1.800" opacity=".55" /><path d={waves(71)} stroke={pine} strokeWidth="1.600" opacity=".4" transform="translate(-12 0)" /></g></>,
  離: <><circle cx="120" cy="46" r="44" fill={red} opacity=".1" /><circle cx="120" cy="46" r="33" fill={red} opacity=".14" /><path d="M121 5c15 18 30 27 30 46 0 17-13 27-31 27S89 68 89 52c0-12 9-17 12-29 7 5 10 9 11 15 6-9 10-19 9-33z" fill={red} /><path d="M121 38c7 9 14 14 14 24 0 9-6 15-15 15s-15-6-15-14c0-7 5-10 7-16 3 2 5 4 5 7 3-4 5-9 4-16z" fill="#e2b46a" /></>,
  艮: <><path d="M-6 82 38 38l26 24 52-56 44 46 30-22 58 52z" fill={moss} opacity=".55" /><path d="M8 82 78 34l40 30 50-38 66 56z" fill={pine} /><path d="M168 26l14 11.900-8-1.500-6 5-6-5-8 .2zM78 34l12 9-6-1-6 4-5-4-7 .2z" fill={mist} /></>,
  兌: <><ellipse cx="120" cy="50" rx="112" ry="27" fill={mist} /><g fill="none" stroke={pine} strokeWidth="1.600"><ellipse cx="132" cy="51" rx="22" ry="5" /><ellipse cx="132" cy="51" rx="46" ry="11" opacity=".6" /><ellipse cx="132" cy="51" rx="74" ry="17" opacity=".35" /></g><g stroke={ink} strokeWidth="1.600" strokeLinecap="round" fill="none"><path d="M38 60q0-24 6-46M48 62q2-20-2-38M30 58q-2-14-8-26M56 60q4-12 11-20" /></g><g fill={gold}><rect x="41.500" y="8" width="5" height="15" rx="2.500" transform="rotate(7 44 15)" /><rect x="43.500" y="20" width="4.500" height="13" rx="2.200" transform="rotate(-5 46 26)" /></g></>,
};

const natureOf = (name: string) => trigrams.find((item) => item.name === name)?.nature.split("／")[0] ?? "";

export function NatureScene({ name }: { name: string }) {
  return <svg className="scenery" viewBox="0 0 240 88" role="img" aria-label={`${natureOf(name)}的圖像`}><rect width="240" height="88" fill="#f3ecdf" /><g transform="translate(0 4)">{scenes[name]}</g></svg>;
}

/** 上卦在上、下卦在下，兩個景象疊成一個卦的畫面。 */
export function HexagramScene({ number, badge = true }: { number: number; badge?: boolean }) {
  const { name, upper, lower } = hexagrams[number - 1];
  return <div className="scenery-frame">
    <svg className="scenery" viewBox="0 0 240 168" role="img" aria-label={`${name}卦：${natureOf(upper)}在上，${natureOf(lower)}在下`}>
      <rect width="240" height="84" fill="#f3ecdf" /><rect y="84" width="240" height="84" fill="#e5decd" />
      <svg y="2" width="240" height="82" viewBox="0 0 240 82">{scenes[upper]}</svg>
      <svg y="86" width="240" height="82" viewBox="0 0 240 82">{scenes[lower]}</svg>
    </svg>
    {badge && <span className="scenery-badge"><Gua code={codeOf(number)} /></span>}
  </div>;
}

export function Taiji() {
  return <svg className="taiji" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="28" fill="#f6f1e6" stroke={ink} strokeWidth="1.500" /><path d="M30 2a28 28 0 0 1 0 56 14 14 0 0 1 0-28 14 14 0 0 0 0-28z" fill={ink} /><circle cx="30" cy="16" r="4" fill={ink} /><circle cx="30" cy="44" r="4" fill="#f6f1e6" /></svg>;
}
