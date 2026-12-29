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

/** 從第 start 點接著畫，書寫時只補新的一小段；finish 會把線收到最後一點。 */
export function drawStroke(context: CanvasRenderingContext2D, stroke: Stroke, start = 0, finish = true) {
  const { points } = stroke;
  const count = points.length / 3;
  const x = (index: number) => points[index * 3];
  const y = (index: number) => points[index * 3 + 1];
  const midX = (index: number) => (x(index) + x(index + 1)) / 2;
  const midY = (index: number) => (y(index) + y(index + 1)) / 2;
  context.strokeStyle = inkColors[stroke.tool][stroke.color].value;
  context.lineCap = "round";
  // 螢光筆墊在筆跡底下，重複塗也不會變深。
  context.globalCompositeOperation = stroke.tool === "marker" ? "destination-over" : "source-over";
  const line = (index: number, draw: () => void) => {
    context.lineWidth = strokeWidth(stroke, points[index * 3 + 2]);
    context.beginPath();
    draw();
    context.stroke();
  };
  for (let index = Math.max(1, start); index < count; index++) line(index, () => {
    if (index === 1) context.moveTo(x(0), y(0)); else context.moveTo(midX(index - 2), midY(index - 2));
    context.quadraticCurveTo(x(index - 1), y(index - 1), midX(index - 1), midY(index - 1));
  });
  if (finish && count) line(count - 1, () => {
    if (count === 1) context.moveTo(x(0), y(0)); else context.moveTo(midX(count - 2), midY(count - 2));
    context.lineTo(x(count - 1), y(count - 1));
  });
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

/** 把備份併進現有筆記：原本的都留著，同一筆不會重複。只回傳有增加的頁。 */
export function mergeInk(current: Ink, incoming: Ink): Ink {
  const changed: Ink = {};
  const key = ({ tool, color, size, points }: Stroke) => `${tool}/${color}/${size}/${points}`;
  for (const [id, strokes] of Object.entries(incoming)) {
    const own = current[id] ?? [];
    const seen = new Set(own.map(key));
    const added = strokes.filter((stroke) => !seen.has(key(stroke)));
    if (added.length) changed[id] = [...own, ...added];
  }
  return changed;
}
