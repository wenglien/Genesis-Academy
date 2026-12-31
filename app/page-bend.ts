/** 書頁彎曲的計算。長度以一頁的寬度為 1：s 是離書脊多遠（0 到 1），y 是離上緣多遠（0 到 PAGE_RATIO），z 是離桌面多高。
 *  每一列都是一條不會伸縮的曲線，從書脊出發，每一小段朝自己的角度走；角度 0 平放在右邊，π 平放在左邊。 */

export const PAGE_RATIO = 900 / 720;
/** 眼睛離書多遠。越近，翻起來的書頁看起來越大。 */
export const EYE = 4.6;

export type Bend = {
  /** 整頁翻過去的程度，0 到 1。 */
  turned: number;
  /** 正的：外緣比書脊先翻過去（手指拉著外緣往左）。負的：外緣落在後面（往右拉，或放手後被空氣擋住）。 */
  curl: number;
  /** 手指抓在哪個高度。 */
  grip: number;
  /** 離手指越遠的地方落後多少；抓角落時，另一角會慢慢才跟上。 */
  lag: number;
  /** 手指往上或往下帶，下半頁和上半頁就會一前一後。 */
  tilt: number;
  /** 外緣跟著手指上下移動的距離。 */
  rise: number;
};

export const flat = (turned: number): Bend => ({ turned, curl: 0, grip: PAGE_RATIO / 2, lag: 0, tilt: 0, rise: 0 });

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
/** 彎曲集中在靠書脊的地方，外緣沒有東西壓著，所以幾乎是直的。 */
const reach = (s: number) => 1.5 * s - 0.5 * s ** 3;
/** 用 logit 相加：中間彎得最明顯，兩端不論怎麼彎都會剛好躺平。 */
const logit = (value: number) => { const safe = clamp(value, 1e-6, 1 - 1e-6); return Math.log(safe / (1 - safe)); };

export function angleAt(s: number, y: number, { turned, curl, grip, lag, tilt }: Bend) {
  const away = (y - grip) / PAGE_RATIO;
  const row = tilt * away - lag * Math.abs(away) ** 1.6;
  const near = reach(s);
  // 書脊把整頁釘住，所以上下的差別越往外越明顯。
  return Math.PI / (1 + Math.exp(-(logit(turned) + curl * (2 * near - 1) + row * (0.35 + 0.65 * near))));
}

const STEPS = 32;
/** 手指那一列，書頁外緣的位置。 */
export function edgeOf(turned: number, curl: number) {
  const bend = { ...flat(turned), curl };
  let x = 0, z = 0;
  for (let step = 0; step < STEPS; step++) {
    const angle = angleAt((step + 0.5) / STEPS, bend.grip, bend);
    x += Math.cos(angle) / STEPS;
    z += Math.sin(angle) / STEPS;
  }
  return { x, z };
}

/** 外緣要到 x 的話，整頁該翻多少。翻得越多，外緣越靠左，所以用二分法就找得到。 */
function turnedToReach(x: number, curl: number) {
  let low = 0, high = 1;
  for (let step = 0; step < 26; step++) {
    const middle = (low + high) / 2;
    if (edgeOf(middle, curl).x > x) low = middle; else high = middle;
  }
  return (low + high) / 2;
}

/** 外緣在畫面上看起來要在 seen 的位置。書頁抬起來會離眼睛比較近、看起來比較外面，要扣掉這一段才會剛好在手指底下。 */
export function turnedFor(seen: number, curl: number) {
  const target = clamp(seen, -1, 1);
  if (target === 1) return 0;
  if (target === -1) return 1;
  const first = turnedToReach(target, curl);
  // 剛離開桌面的時候不扣，書頁才不會突然彈起來。
  const share = clamp((1 - Math.abs(target)) / 0.35, 0, 1);
  return turnedToReach(target * (1 - share * edgeOf(first, curl).z / EYE), curl);
}

/** 反過來：現在的外緣看起來在哪裡。 */
export function seenEdge(turned: number, curl: number) {
  let low = -1, high = 1;
  for (let step = 0; step < 18; step++) {
    const middle = (low + high) / 2;
    if (turnedFor(middle, curl) > turned) low = middle; else high = middle;
  }
  return (low + high) / 2;
}

/** 每個點 6 個數字：位置 x y z 與紙面朝上那一面的法線。 */
export const POINT = 6;
export function bendPage(bend: Bend, columns: number, rows: number, points = new Float32Array((columns + 1) * (rows + 1) * POINT)) {
  const at = (row: number, column: number) => (row * (columns + 1) + column) * POINT;
  const height = PAGE_RATIO / rows;
  const lift = bend.rise * Math.sin(Math.PI * clamp(bend.turned, 0, 1));
  for (let row = 0; row <= rows; row++) {
    let x = 0, z = 0;
    for (let column = 0; column <= columns; column++) {
      if (column) {
        const angle = angleAt((column - 0.5) / columns, row * height, bend);
        x += Math.cos(angle) / columns;
        z += Math.sin(angle) / columns;
      }
      const index = at(row, column);
      points[index] = x;
      points[index + 1] = row * height + lift * (column / columns) ** 2;
      points[index + 2] = z;
    }
  }
  // 紙也不能直向拉長：上下兩列錯開多少，就往手指那一列縮回來多少，角落才會像真的一樣折進來。
  const held = Math.round(clamp(bend.grip / PAGE_RATIO, 0, 1) * rows);
  for (const step of [-1, 1]) for (let row = held + step; row >= 0 && row <= rows; row += step) for (let column = 1; column <= columns; column++) {
    const index = at(row, column), before = at(row - step, column);
    const dx = points[index] - points[before], dz = points[index + 2] - points[before + 2];
    points[index + 1] = points[before + 1] + step * Math.sqrt(Math.max(height * height * 0.2, height * height - dx * dx - dz * dz));
  }
  for (let row = 0; row <= rows; row++) for (let column = 0; column <= columns; column++) {
    const left = at(row, Math.max(0, column - 1)), right = at(row, Math.min(columns, column + 1));
    const above = at(Math.max(0, row - 1), column), below = at(Math.min(rows, row + 1), column);
    const ax = points[right] - points[left], ay = points[right + 1] - points[left + 1], az = points[right + 2] - points[left + 2];
    const bx = points[below] - points[above], by = points[below + 1] - points[above + 1], bz = points[below + 2] - points[above + 2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const length = Math.hypot(nx, ny, nz) || 1;
    const index = at(row, column);
    points[index + 3] = nx / length;
    points[index + 4] = ny / length;
    points[index + 5] = nz / length;
  }
  return points;
}
