/** 小點：把太極轉成一張臉，兩個魚眼就是眼睛。淺色是陽，深色是陰；頭上兩條線，斷開的是陰，連著的是陽。
 *  這裡只有圖形，網站（mascot.tsx）和標誌檔（scripts/build-logo.mjs）共用。原點在臉的正中央，半徑 76。
 *  手腳、輪廓和頭上的線用 currentColor：放在深色背景時改成淺色就看得到。 */
export const palette = { cream: "#fff4dc", green: "#17332b", red: "#f04e32", yellow: "#ffc94a" };
export const moods = ["hi", "wink", "joy", "wow", "calm"];
/** 全身的範圍，腳底剛好貼齊下緣，可以直接站在別的東西上面。 */
export const bodyBox = "-98 -113 196 210";

const { cream, green, red } = palette;
const line = (d, color, width) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const spot = (x, y, r, color) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;

const eye = (x, color, other, shape) => shape === "open" ? spot(x, -4, 12.5, color)
  : shape === "wide" ? spot(x, -4, 18, color) + spot(x + 6, -10, 5.5, other)
  : line(shape === "line" ? `M${x - 14} -4H${x + 14}` : shape === "smile" ? `M${x - 14} 2Q${x} -17 ${x + 14} 2` : `M${x - 14} -6Q${x} 7 ${x + 14} -6`, color, 9.5);
const eyes = { hi: ["open", "open"], wink: ["open", "line"], joy: ["smile", "smile"], wow: ["wide", "wide"], calm: ["rest", "rest"] };
const mouths = {
  hi: line("M-9 31Q2 42 13 31", cream, 7),
  wink: line("M-9 31Q2 42 13 31", cream, 7),
  joy: `<path d="M-13 28H17Q15 50 2 50T-13 28Z" fill="${red}" stroke="${cream}" stroke-width="6" stroke-linejoin="round"/>`,
  wow: `<ellipse cx="2" cy="37" rx="7" ry="9" fill="${cream}"/>`,
  calm: line("M-6 34H10", cream, 7),
};
/** 左手、右手。 */
const arms = { hi: ["M-66 22Q-90 32 -92 46", "M66 18Q92 12 92 -12"], wink: ["M-66 22Q-90 32 -92 46", "M66 22Q90 32 92 46"], joy: ["M-66 10Q-92 -2 -90 -28", "M66 10Q92 -2 90 -28"], wow: ["M-66 26Q-88 36 -90 50", "M66 26Q88 36 90 50"], calm: ["M-66 26Q-86 40 -78 54", "M66 26Q86 40 78 54"] };

/** 臉。outline 是外框的顏色，不需要外框就不給；bold 給很小的圖示用，只留眼睛，而且畫大一點。 */
export function face(mood, { outline = "", bold = false } = {}) {
  const look = bold ? spot(-38, -2, 17, green) + line("M21 -2H55", cream, 15) : `<g class="eyes">${eye(-38, green, cream, eyes[mood][0])}${eye(38, cream, green, eyes[mood][1])}</g>${mouths[mood]}`;
  return `<circle r="76" fill="${cream}"/><path d="M-76 0A38 38 0 0 0 0 0A38 38 0 0 1 76 0A76 76 0 0 1 -76 0Z" fill="${green}"/>${outline ? `<circle r="76" fill="none" stroke="${outline}" stroke-width="7"/>` : ""}${look}`;
}

/** 全身。 */
export function body(mood) {
  const ink = "currentColor", [left, right] = arms[mood];
  return `<g class="whole">${line("M-24 68V92H-34M24 68V92H34", ink, 10)}<g class="arm-left">${line(left, ink, 10)}</g><g class="arm-right">${line(right, ink, 10)}</g><g transform="rotate(-10)">${line("M-17 -90H17", ink, 9)}${line("M-16 -105H-8M8 -105H16", ink, 9)}${face(mood, { outline: ink })}</g></g>`;
}
