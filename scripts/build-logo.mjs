/** 產生 public/brand 裡的 logo。改了圖形就重跑：node scripts/build-logo.mjs
 *  圖形的意思：一點朱紅是太極的魚眼，也是「有點」的點；八卦化成環繞太極的三圈軌道，由內到外是初爻、二爻、三爻。 */
import { mkdir, writeFile } from "node:fs/promises";
import { wordmark } from "../app/wordmark.mjs";

const colors = { sky: "#16302a", deep: "#0b1614", cream: "#f6eedc", ink: "#101d1a", red: "#d2452f", gold: "#d9b36c" };
/** 先天八卦：乾在上、坤在下，從乾開始順時針。卦畫由內（初爻）往外寫，1 是陽，0 是陰。 */
export const bagua = [["乾", "111"], ["巽", "011"], ["坎", "010"], ["艮", "001"], ["坤", "000"], ["震", "100"], ["離", "101"], ["兌", "110"]];

/** 太極、三圈軌道與衛星軌道的半徑。 */
const GLOBE = 39, RINGS = [51.5, 60, 68.5], ORBIT = 83.5;

const round = (value) => Math.round(value * 100) / 100;
/** 以正上方為 0 度、順時針量的圓弧。 */
const arc = (radius, from, to) => {
  const at = (degree) => { const angle = (degree - 90) * Math.PI / 180; return `${round(radius * Math.cos(angle))} ${round(radius * Math.sin(angle))}`; };
  return `M${at(from)}A${radius} ${radius} 0 0 1 ${at(to)}`;
};

/** 陽在左、由下往上長，頭在上；陰在右、頭在下。和先天八卦的乾上坤下相合。 */
export function taiji(radius) {
  const half = radius / 2;
  return `<circle r="${radius}" fill="${colors.cream}"/><path d="M0 ${-radius}A${radius} ${radius} 0 0 1 0 ${radius}A${half} ${half} 0 0 1 0 0A${half} ${half} 0 0 0 0 ${-radius}Z" fill="${colors.ink}"/>`;
}

const rings = (radii, width, span = 35, gap = 8.5) => radii.map((radius, line) => {
  const segments = bagua.map(([, code], index) => {
    const center = index * 45;
    const reach = span / 2;
    const path = code[line] === "1" ? arc(radius, center - reach, center + reach) : arc(radius, center - reach, center - gap / 2) + arc(radius, center + gap / 2, center + reach);
    return `<path d="${path}" style="--i:${index}"/>`;
  }).join("");
  return `<g class="ring" style="--line:${line}" stroke-width="${width}">${segments}</g>`;
}).join("");

/** 固定的「隨機」星星：彼此保持距離，也避開衛星的軌道。 */
function stars(count, inner, outer) {
  let seed = 11;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const placed = [];
  for (let tries = 0; placed.length < count && tries < 4000; tries++) {
    const angle = tries * 2.39996 + next() * 0.9, distance = inner + (outer - inner) * Math.sqrt(next());
    const star = { x: distance * Math.cos(angle), y: distance * Math.sin(angle), size: next() ** 2 * 0.95 + 0.35 };
    if (Math.abs(distance - ORBIT) < 3.5 || Math.max(Math.abs(star.x), Math.abs(star.y)) > 97 || placed.some(({ x, y }) => Math.hypot(x - star.x, y - star.y) < 11)) continue;
    placed.push(star);
  }
  return placed.map(({ x, y, size }, index) => `<circle cx="${round(x)}" cy="${round(y)}" r="${round(size)}" style="--i:${index}"/>`).join("");
}

const motion = `
.ring{fill:none;stroke:${colors.cream};stroke-linecap:butt}
.stars{fill:${colors.cream}}
.turn,.core,.orbit,.seed,.eye{transform-origin:0 0}
@media (prefers-reduced-motion:no-preference){
.core{animation:bloom 1.5s cubic-bezier(.2,.9,.25,1) .45s backwards}
.turn-core{animation:spin 48s linear infinite}
.turn-ring{animation:spin 120s linear infinite reverse}
.orbit{animation:spin 16s linear infinite}
.halo{animation:fade 1.2s ease-out 1s backwards}
.seed{animation:seed 1.15s ease-in-out both}
.ring path{animation:draw .5s cubic-bezier(.2,.8,.3,1) calc(1.55s + var(--line)*.42s + var(--i)*.045s) backwards}
.path,.moon{animation:fade .9s ease-out 3s backwards}
.stars circle{animation:fade .8s ease-out calc(2.6s + var(--i)*.03s) backwards,twinkle 4.5s ease-in-out calc(4s + var(--i)*.37s) infinite}
}
.turn-core,.turn-ring{transform-origin:0 0}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes bloom{from{transform:scale(.02) rotate(-560deg)}}
@keyframes seed{0%{opacity:1;transform:scale(0)}38%{opacity:1;transform:scale(1.5)}55%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(1)}}
@keyframes draw{from{opacity:0;transform:scale(.82) rotate(-14deg)}}
@keyframes fade{from{opacity:0}}
@keyframes twinkle{50%{opacity:.25}}
.ring path{transform-origin:0 0}`;

const defs = `<defs><radialGradient id="sky" cx="50%" cy="42%" r="62%"><stop offset="0" stop-color="#2a5548"/><stop offset=".55" stop-color="${colors.sky}"/><stop offset="1" stop-color="${colors.deep}"/></radialGradient><radialGradient id="halo"><stop offset=".5" stop-color="${colors.gold}" stop-opacity=".5"/><stop offset="1" stop-color="${colors.gold}" stop-opacity="0"/></radialGradient><radialGradient id="globe" cx="36%" cy="28%" r="78%"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></radialGradient></defs>`;

/** 完整的標誌。still 是不會動的版本；square 是滿版方形，給 App 圖示用。 */
export function emblem({ still = false, square = false, scale = 1 } = {}) {
  const body = `<circle class="halo" r="56" fill="url(#halo)"/><g class="turn-ring">${rings(RINGS, 4.7, 35, 8)}</g>`
    + `<circle class="path" r="${ORBIT}" fill="none" stroke="${colors.gold}" stroke-opacity=".34" stroke-width=".7"/><g class="orbit"><g class="moon"><path d="${arc(ORBIT, -52, -4)}" fill="none" stroke="url(#tail)" stroke-width="1.6" stroke-linecap="round"/><circle cy="${-ORBIT}" r="2.7" fill="${colors.gold}"/></g></g>`
    + `<g class="turn-core"><g class="core">${taiji(GLOBE)}<circle cy="${GLOBE / 2}" r="6.6" fill="${colors.cream}"/></g></g><circle class="core" r="${GLOBE}" fill="url(#globe)"/><g class="turn-core"><g class="core"><circle cy="${-GLOBE / 2}" r="7" fill="${colors.red}"/></g></g><circle class="seed" r="7" fill="${colors.red}"${still ? ' opacity="0"' : ""}/>`;
  const tail = `<defs><linearGradient id="tail" gradientUnits="userSpaceOnUse" x1="-66" y1="-51" x2="-6" y2="-83"><stop offset="0" stop-color="${colors.gold}" stop-opacity="0"/><stop offset="1" stop-color="${colors.gold}"/></linearGradient></defs>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img" aria-label="有點易思"><title>有點易思</title><style>${still ? `.ring{fill:none;stroke:${colors.cream}}.stars{fill:${colors.cream}}.seed{display:none}` : `${motion}
@media (prefers-reduced-motion:reduce){.seed{display:none}}`}</style>${defs}${tail}${square ? '<rect width="200" height="200" fill="url(#sky)"/>' : '<circle cx="100" cy="100" r="100" fill="url(#sky)"/><circle cx="100" cy="100" r="99.500" fill="none" stroke="#fff" stroke-opacity=".09"/>'}<g transform="translate(100 100)"><g class="stars">${stars(square ? 40 : 26, 74, square ? 136 : 96)}</g><g transform="scale(${scale})">${body}</g></g></svg>`;
}

/** 首頁夜空裡的背景：只有三圈八卦軌道，沒有底色。 */
export const orbits = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-90 -90 180 180"><style>.ring{fill:none;stroke:${colors.cream}}</style><g opacity=".085">${rings([58, 69, 80], 3.4, 36, 7)}</g><circle r="88" fill="none" stroke="${colors.gold}" stroke-width=".4" opacity=".3"/></svg>`;

/** 小尺寸用：只留太極、紅點和一圈粗一點的軌道。 */
export function mark({ ring = true } = {}) {
  const radius = ring ? 58 : 84;
  const eye = radius * 0.19;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img" aria-label="有點易思"><title>有點易思</title>${defs}<circle cx="100" cy="100" r="100" fill="url(#sky)"/><g transform="translate(100 100)">${ring ? `<g fill="none" stroke="${colors.cream}">${rings([79], 9, 34, 11)}</g>` : ""}${taiji(radius)}<circle cy="${-radius / 2}" r="${eye}" fill="${colors.red}"/><circle cy="${radius / 2}" r="${eye}" fill="${colors.cream}"/></g></svg>`;
}

/** 圖形加文字的橫式標誌。tone 是放在淺色或深色背景上。 */
export function lockup(tone) {
  const [left, top, width, height] = wordmark.viewBox.split(" ").map(Number);
  const text = tone === "light" ? "#17231f" : colors.cream;
  const inner = emblem({ still: true }).replace("<svg ", '<svg x="0" y="0" width="200" height="200" ');
  const glyphs = wordmark.strokes.map(([x, path]) => `<path d="${path}" transform="translate(${x} 0)"/>`).join("") + `<path d="${wordmark.dot[1]}" transform="translate(${wordmark.dot[0]} 0)" fill="${tone === "light" ? "#b3352a" : "#ff7d6b"}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${240 + Math.ceil(width * 0.13)} 200" role="img" aria-label="有點易思">${inner}<g fill="${text}" transform="translate(236 ${100 + (height / 2 + top) * -0.13 - 0}) scale(.13 -.13) translate(${-left} 0)">${glyphs}</g></svg>`;
}

if (process.argv[1]?.endsWith("build-logo.mjs")) {
  const folder = new URL("../public/brand/", import.meta.url);
  await mkdir(folder, { recursive: true });
  const files = { "logo.svg": emblem(), "logo-still.svg": emblem({ still: true }), "icon.svg": emblem({ still: true, square: true, scale: 0.98 }), "mark.svg": mark(), "orbits.svg": orbits(), "favicon.svg": mark({ ring: false }), "lockup.svg": lockup("light"), "lockup-dark.svg": lockup("dark") };
  for (const [name, svg] of Object.entries(files)) await writeFile(new URL(name, folder), svg);
  console.log(Object.entries(files).map(([name, svg]) => `${name} ${(svg.length / 1024).toFixed(1)} KB`).join("\n"));
}
