/** 筆跡一律用書頁座標（720×900）保存，畫面放大、縮小或轉向時才不會跑位。 */
export const PAGE_WIDTH = 720;
export const PAGE_HEIGHT = 900;

export type InkTool = "pen" | "marker";
/** points 依序是 x、y、壓力，三個一組。 */
export type Stroke = { tool: InkTool; color: number; size: number; points: number[] };
export type Ink = Record<string, Stroke[]>;

export const inkColors: Record<InkTool, { name: string; value: string }[]> = {
  pen: [{ name: "墨色", value: "#1f2a26" }, { name: "朱紅", value: "#b3352a" }, { name: "靛藍", value: "#23508e" }, { name: "竹綠", value: "#2c7449" }],
  marker: [{ name: "黃色", value: "#ffe27a" }, { name: "粉色", value: "#ffc6bd" }, { name: "藍色", value: "#b9def5" }, { name: "綠色", value: "#c8e8ae" }],
};
export const inkSizes: Record<InkTool, number[]> = { pen: [1.8, 3, 5], marker: [14, 22, 32] };

const strokeWidth = ({ tool, size }: Stroke, pressure: number) => inkSizes[tool][size] * (tool === "pen" ? 0.4 + pressure * 1.2 : 1);

/** 加入一點；離上一點太近就略過。回傳是否真的加入。 */
export function addPoint(stroke: Stroke, x: number, y: number, pressure: number) {
  const { points } = stroke;
  const end = points.length;
  if (end && Math.hypot(points[end - 3] - x, points[end - 2] - y) < 0.7) return false;
  points.push(Math.round(x * 10) / 10, Math.round(y * 10) / 10, Math.round(pressure * 100) / 100);
  return true;
}

type Outline = Pick<CanvasPath, "moveTo" | "lineTo" | "quadraticCurveTo" | "arc" | "closePath">;

/** 撫平手抖與忽大忽小的筆壓。點與點靠得近才修，快速劃過的長線不會被拉歪；頭尾兩點不動，筆尖不會落後。 */
function centerline(stroke: Stroke) {
  const count = stroke.points.length / 3;
  let x = Array.from({ length: count }, (_, index) => stroke.points[index * 3]);
  let y = Array.from({ length: count }, (_, index) => stroke.points[index * 3 + 1]);
  let radius = Array.from({ length: count }, (_, index) => strokeWidth(stroke, stroke.points[index * 3 + 2]) / 2);
  for (let pass = 0; pass < 2 && count > 2; pass++) {
    const nextX = [...x], nextY = [...y];
    for (let index = 1; index < count - 1; index++) {
      const gap = Math.max(Math.hypot(x[index] - x[index - 1], y[index] - y[index - 1]), Math.hypot(x[index + 1] - x[index], y[index + 1] - y[index]));
      const pull = Math.max(0, 1 - gap / 8) / 2;
      nextX[index] += ((x[index - 1] + x[index + 1]) / 2 - x[index]) * pull;
      nextY[index] += ((y[index - 1] + y[index + 1]) / 2 - y[index]) * pull;
    }
    x = nextX;
    y = nextY;
  }
  if (stroke.tool === "pen") for (let pass = 0; pass < 3; pass++) radius = radius.map((value, index) => (radius[Math.max(0, index - 1)] + value * 2 + radius[Math.min(count - 1, index + 1)]) / 4);
  return { count, x, y, radius };
}

/** 把一筆描成一個封閉的輪廓，粗細變化才會平滑；joints 是急轉彎處補上的圓角。 */
export function traceStroke(stroke: Stroke, outline: Outline, joints: Outline) {
  const { count, x, y, radius } = centerline(stroke);
  if (!count) return;
  if (count === 1) {
    outline.moveTo(x[0] + radius[0], y[0]);
    outline.arc(x[0], y[0], radius[0], 0, Math.PI * 2);
    return;
  }
  const left: number[] = [], right: number[] = [];
  const side = (index: number, normalX: number, normalY: number) => {
    left.push(x[index] + normalX * radius[index], y[index] + normalY * radius[index]);
    right.push(x[index] - normalX * radius[index], y[index] - normalY * radius[index]);
  };
  const heading: [number, number][] = [];
  for (let index = 0; index < count - 1; index++) {
    const dx = x[index + 1] - x[index], dy = y[index + 1] - y[index], length = Math.hypot(dx, dy);
    heading.push(length > 1e-6 ? [dx / length, dy / length] : heading[index - 1] ?? [1, 0]);
  }
  side(0, -heading[0][1], heading[0][0]);
  for (let index = 1; index < count - 1; index++) {
    const [inX, inY] = heading[index - 1], [outX, outY] = heading[index];
    if (inX * outX + inY * outY < 0.6) {
      side(index, -inY, inX);
      side(index, -outY, outX);
      joints.moveTo(x[index] + radius[index], y[index]);
      joints.arc(x[index], y[index], radius[index], 0, Math.PI * 2);
    } else {
      const length = Math.hypot(inX + outX, inY + outY);
      side(index, -(inY + outY) / length, (inX + outX) / length);
    }
  }
  const last = count - 1;
  const [endX, endY] = heading[last - 1];
  side(last, -endY, endX);
  const curve = (points: number[]) => {
    for (let index = 2; index < points.length - 2; index += 2) outline.quadraticCurveTo(points[index], points[index + 1], (points[index] + points[index + 2]) / 2, (points[index + 1] + points[index + 3]) / 2);
    outline.lineTo(points[points.length - 2], points[points.length - 1]);
  };
  const reversed: number[] = [];
  for (let index = right.length - 2; index >= 0; index -= 2) reversed.push(right[index], right[index + 1]);
  const start = Math.atan2(heading[0][1], heading[0][0]), end = Math.atan2(endY, endX), quarter = Math.PI / 2;
  outline.moveTo(left[0], left[1]);
  curve(left);
  outline.arc(x[last], y[last], radius[last], end + quarter, end - quarter, true);
  curve(reversed);
  outline.arc(x[0], y[0], radius[0], start - quarter, start - quarter * 3, true);
  outline.closePath();
}

const shapes = new WeakMap<Stroke, Path2D[]>();

function shapeOf(stroke: Stroke) {
  const outline = new Path2D(), joints = new Path2D();
  traceStroke(stroke, outline, joints);
  return [outline, joints];
}

/** 畫一筆。寫完的筆跡會記住輪廓，翻頁與重畫時不必重算；live 是還在寫的那一筆。 */
export function drawStroke(context: CanvasRenderingContext2D, stroke: Stroke, live = false) {
  let shape = live ? undefined : shapes.get(stroke);
  if (!shape) {
    shape = shapeOf(stroke);
    if (!live) shapes.set(stroke, shape);
  }
  context.fillStyle = inkColors[stroke.tool][stroke.color].value;
  // 螢光筆墊在筆跡底下，重複塗也不會變深。
  context.globalCompositeOperation = stroke.tool === "marker" ? "destination-over" : "source-over";
  for (const path of shape) context.fill(path);
}

/** 橡皮擦碰到這一筆了嗎？ */
export function touchesStroke(stroke: Stroke, x: number, y: number, radius: number) {
  const { points } = stroke;
  const reach = radius + inkSizes[stroke.tool][stroke.size] / 2;
  for (let index = 0; index < points.length; index += 3) {
    const next = index + 3 < points.length ? index + 3 : index;
    const dx = points[next] - points[index];
    const dy = points[next + 1] - points[index + 1];
    const along = Math.min(1, Math.max(0, ((x - points[index]) * dx + (y - points[index + 1]) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(points[index] + dx * along - x, points[index + 1] + dy * along - y) <= reach) return true;
  }
  return false;
}

const BACKUP_KIND = "taiyi-book-notes";

export const makeBackup = (ink: Ink) => JSON.stringify({ kind: BACKUP_KIND, version: 1, pages: Object.fromEntries(Object.entries(ink).filter(([, strokes]) => strokes.length)) });

function isStroke(value: unknown): value is Stroke {
  if (typeof value !== "object" || value === null) return false;
  const { tool, color, size, points } = value as Stroke;
  return (tool === "pen" || tool === "marker") && Number.isInteger(color) && color in inkColors[tool] && Number.isInteger(size) && size in inkSizes[tool]
    && Array.isArray(points) && points.length > 0 && points.length % 3 === 0 && points.every((point) => Number.isFinite(point));
}

/** 讀不懂的檔案整份拒絕，不會只還原一半。 */
export function readBackup(text: string): Ink {
  let data: { kind?: unknown; pages?: unknown } | null = null;
  try { data = JSON.parse(text); } catch { /* 下面統一回報 */ }
  const pages = data?.kind === BACKUP_KIND ? data.pages : null;
  if (typeof pages !== "object" || pages === null || !Object.values(pages).every((strokes) => Array.isArray(strokes) && strokes.every(isStroke))) throw new Error("這不是太易學堂的筆記備份檔，或檔案已經損壞。");
  return Object.fromEntries(Object.entries(pages as Ink).map(([id, strokes]) => [id, strokes.map(({ tool, color, size, points }) => ({ tool, color, size, points }))]));
}

const texts = new WeakMap<Stroke, string>();

/** 壓成一行字：工具、顏色、粗細，再接每一點與前一點的差。比直接存座標小一半以上，存檔也快得多。 */
export function encodeStroke(stroke: Stroke) {
  let text = texts.get(stroke);
  if (text === undefined) {
    const { tool, color, size, points } = stroke;
    const units = points.map((value, index) => Math.round(value * (index % 3 === 2 ? 100 : 10)));
    text = [tool, color, size, ...units.map((value, index) => index < 3 ? value : value - units[index - 3])].join(" ");
    texts.set(stroke, text);
  }
  return text;
}

/** 還原 encodeStroke；不是有效的筆跡就回傳 null。打開書時會一次讀進上萬筆，所以逐字讀，不用正規表示式。 */
export function decodeStroke(text: string, id?: string): Stroke | null {
  const space = text.indexOf(" ");
  if (space < 0 || text.length > 600_000) return null;
  const numbers: number[] = [];
  for (let at = space + 1; at <= text.length; at++) {
    const negative = text.charCodeAt(at) === 45;
    if (negative) at++;
    const from = at;
    let value = 0;
    for (let code = text.charCodeAt(at); code >= 48 && code <= 57; code = text.charCodeAt(++at)) value = value * 10 + code - 48;
    if (at === from || at - from > 7 || (at < text.length && text.charCodeAt(at) !== 32)) return null;
    numbers.push(negative ? -value : value);
  }
  const [color, size] = numbers;
  const points: number[] = [];
  let x = 0, y = 0, pressure = 0;
  for (let index = 2; index + 2 < numbers.length; index += 3) points.push((x += numbers[index]) / 10, (y += numbers[index + 1]) / 10, (pressure += numbers[index + 2]) / 100);
  const stroke = { tool: text.slice(0, space), color, size, points };
  if ((numbers.length - 2) % 3 || !isStroke(stroke)) return null;
  texts.set(stroke, text);
  if (id) ids.set(stroke, id);
  return stroke;
}

/** cyrb53：不同種子各算一次，合起來約 106 位元，同一頁不會撞號。 */
function hash(text: string, seed: number) {
  let a = 0xdeadbeef ^ seed;
  let b = 0x41c6ce57 ^ seed;
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

const ids = new WeakMap<Stroke, string>();

/** 筆跡的編號由內容決定，所以每台裝置、每份備份算出來都一樣。 */
export function strokeId(stroke: Stroke) {
  let id = ids.get(stroke);
  if (!id) {
    const text = encodeStroke(stroke);
    ids.set(stroke, id = `${hash(text, 1)}z${hash(text, 2)}`);
  }
  return id;
}

/** 把「from 改成 to」這個動作套用到 target：只加上新寫的、拿掉擦掉的，target 其他的筆跡都不動。 */
export function applyChange(target: Stroke[], from: Stroke[], to: Stroke[]): Stroke[] {
  if (target === from || from === to) return from === to ? target : to;
  const before = new Set(from.map(strokeId));
  const after = new Set(to.map(strokeId));
  const present = new Set(target.map(strokeId));
  const kept = target.filter((stroke) => !before.has(strokeId(stroke)) || after.has(strokeId(stroke)));
  const added = to.filter((stroke) => !before.has(strokeId(stroke)) && !present.has(strokeId(stroke)));
  return added.length || kept.length < target.length ? [...kept, ...added] : target;
}

/** 把備份併進現有筆記：原本的都留著，同一筆不會重複。只回傳有增加的頁。 */
export function mergeInk(current: Ink, incoming: Ink): Ink {
  const changed: Ink = {};
  for (const [id, strokes] of Object.entries(incoming)) {
    const own = current[id] ?? [];
    const merged = applyChange(own, [], strokes);
    if (merged.length > own.length) changed[id] = merged;
  }
  return changed;
}
