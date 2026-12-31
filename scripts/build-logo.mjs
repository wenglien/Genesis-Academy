/** 產生 public/brand 裡的標誌。改了圖形就重跑：node scripts/build-logo.mjs
 *  標誌是「小點」，圖形在 app/mascot.mjs；首頁夜空的背景是三圈八卦軌道，由內到外是初爻、二爻、三爻。 */
import { mkdir, writeFile } from "node:fs/promises";
import { brush } from "../app/brush.ts";
import { face, palette } from "../app/mascot.mjs";

const colors = { ...palette, gold: "#d9b36c" };
/** 先天八卦：乾在上、坤在下，從乾開始順時針。卦畫由內（初爻）往外寫，1 是陽，0 是陰。 */
export const bagua = [["乾", "111"], ["巽", "011"], ["坎", "010"], ["艮", "001"], ["坤", "000"], ["震", "100"], ["離", "101"], ["兌", "110"]];

const round = (value) => Math.round(value * 100) / 100;
/** 以正上方為 0 度、順時針量的圓弧。 */
const arc = (radius, from, to) => {
  const at = (degree) => { const angle = (degree - 90) * Math.PI / 180; return `${round(radius * Math.cos(angle))} ${round(radius * Math.sin(angle))}`; };
  return `M${at(from)}A${radius} ${radius} 0 0 1 ${at(to)}`;
};

const rings = (radii, width, span = 35, gap = 8.5) => radii.map((radius, line) => {
  const segments = bagua.map(([, code], index) => {
    const center = index * 45;
    const reach = span / 2;
    const path = code[line] === "1" ? arc(radius, center - reach, center + reach) : arc(radius, center - reach, center - gap / 2) + arc(radius, center + gap / 2, center + reach);
    return `<path d="${path}" style="--i:${index}"/>`;
  }).join("");
  return `<g class="ring" style="--line:${line}" stroke-width="${width}">${segments}</g>`;
}).join("");

/** 首頁夜空裡的背景：只有三圈八卦軌道，沒有底色。 */
export const orbits = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-90 -90 180 180"><style>.ring{fill:none;stroke:#f6eedc}</style><g opacity=".085">${rings([58, 69, 80], 3.4, 36, 7)}</g><circle r="88" fill="none" stroke="${colors.gold}" stroke-width=".4" opacity=".3"/></svg>`;

const svg = (box, content) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" role="img" aria-label="有點易思"><title>有點易思</title>${content}</svg>`;
const tilted = (scale, content) => `<g transform="translate(100 100) rotate(-10) scale(${scale})">${content}</g>`;

/** 圓形的標誌：眨眼的小點，朱紅底。 */
export const mark = () => svg("0 0 200 200", `<circle cx="100" cy="100" r="100" fill="${colors.red}"/>${tilted(1.04, face("wink"))}`);
/** 「問小點」的入口：睜開眼睛，亮黃底，才不會和首頁的標誌混在一起。 */
export const ask = () => svg("0 0 200 200", `<circle cx="100" cy="100" r="100" fill="${colors.yellow}"/>${tilted(1.04, face("hi"))}`);
/** App 圖示：滿版方形。臉留在中間，手機裁成圓形也不會切到。 */
export const icon = () => svg("0 0 200 200", `<rect width="200" height="200" fill="${colors.red}"/>${tilted(1.02, face("wink"))}`);
/** 瀏覽器分頁：只有十幾個像素，去掉嘴，眼睛畫大。 */
export const favicon = () => svg("0 0 200 200", `<circle cx="100" cy="100" r="100" fill="${colors.red}"/>${tilted(1.1, face("wink", { bold: true }))}`);

/** 圖形加文字的橫式標誌。tone 是放在淺色或深色背景上。 */
export function lockup(tone) {
  const [left, top, width, height] = brush.viewBox.split(" ").map(Number), scale = 0.15;
  const letters = brush.letters.map(({ x, outline }) => `<path d="${outline}" transform="translate(${x})"/>`).join("") + `<path d="${brush.dot.outline}" transform="translate(${brush.dot.x})" fill="${colors.red}"/>`;
  return svg(`0 0 ${Math.ceil(236 + width * scale)} 200`, `<circle cx="100" cy="100" r="100" fill="${colors.red}"/>${tilted(1.04, face("wink"))}<g fill="${tone === "light" ? "#17231f" : colors.cream}" transform="translate(232 100) scale(${scale}) translate(${-left} ${-top - height / 2})">${letters}</g>`);
}

if (process.argv[1]?.endsWith("build-logo.mjs")) {
  const folder = new URL("../public/brand/", import.meta.url);
  await mkdir(folder, { recursive: true });
  const files = { "mark.svg": mark(), "ask.svg": ask(), "icon.svg": icon(), "favicon.svg": favicon(), "orbits.svg": orbits(), "lockup.svg": lockup("light"), "lockup-dark.svg": lockup("dark") };
  for (const [name, content] of Object.entries(files)) await writeFile(new URL(name, folder), content);
  console.log(Object.entries(files).map(([name, content]) => `${name} ${(content.length / 1024).toFixed(1)} KB`).join("\n"));
}
