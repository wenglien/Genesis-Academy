import { PAGE_RATIO, type Bend } from "./page-bend";

/** 翻頁的計算。turned 是書頁翻過去的程度：0 平放在右邊，1 平放在左邊，中間是立起來的角度。 */

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** 一次一頁時，翻過書脊的那一半在畫面外，所以往回翻從立起來的位置開始，往前翻過了書脊就算翻完。 */
export const restingAt = (forward: boolean, spread: boolean) => forward ? 0 : spread ? 1 : 0.5;

/** 手指要拖幾頁寬，書頁才算從一邊翻到另一邊。at 是手指離書脊幾頁寬：右頁外緣是 1，左頁外緣是 -1。
 *  不論從哪裡開始拖，書頁外緣都會慢慢跟到手指底下。 */
export function dragSpan(at: number, forward: boolean, spread: boolean) {
  if (spread) return Math.max(1, forward ? 1 + at : 1 - at);
  return Math.max(0.4, forward ? at : 1 - at) * 2;
}

/** 書頁外緣的水平位置 → 翻的角度。外緣等速移動時，看起來才像黏在手指上。 */
export const turnedAt = (progress: number) => Math.acos(1 - 2 * clamp(progress, 0, 1)) / Math.PI;
export const progressAt = (turned: number) => (1 - Math.cos(clamp(turned, 0, 1) * Math.PI)) / 2;

/** 放手時要翻過去還是彈回來。甩得夠快就照甩的方向，慢慢拖就看拖了多遠。speed 是每秒幾像素，往左是負的。 */
export function settlesForward(progress: number, speed: number, forward: boolean, spread: boolean) {
  if (Math.abs(speed) > 280) return speed < 0;
  const far = spread ? 0.3 : 0.18;
  return forward ? progress > far : progress > restingAt(false, spread) - far;
}

/** 手指最後一小段的速度（每秒幾像素）。放手前停住就是 0，慢慢拖不會被當成甩。 */
export function fingerSpeed(samples: { x: number; at: number }[], now: number) {
  const recent = samples.filter(({ at }) => now - at <= 120);
  const last = recent.at(-1);
  if (!last || recent.length < 2 || now - last.at > 90) return 0;
  return (last.x - recent[0].x) / Math.max(1, last.at - recent[0].at) * 1000;
}

/** 沒有回彈的彈簧。放手當下的速度會接著用，動作才不會斷掉。edge 是到哪裡就看不見、可以提早結束。回傳下一刻的位置與速度。 */
export function springStep(turned: number, speed: number, goal: number, seconds: number, stiffness: number, edge = goal): [number, number, boolean] {
  const damping = 2 * Math.sqrt(stiffness);
  for (let left = Math.min(seconds, 0.05); left > 0; left -= 0.004) {
    const step = Math.min(left, 0.004);
    speed += (stiffness * (goal - turned) - damping * speed) * step;
    turned += speed * step;
  }
  const passed = goal ? turned >= edge : turned <= edge;
  const done = passed || (Math.abs(goal - turned) < 0.003 && Math.abs(speed) < 0.08);
  return done ? [goal, 0, true] : [turned, speed, false];
}

/** 手指怎麼拿著這張紙。 */
export type Hold = {
  /** 外緣走了多遠：0 在右邊，1 在左邊。 */
  progress: number;
  /** 最近往哪邊拖：1 是往左，-1 是往右。 */
  way: number;
  /** 多快，每秒幾頁寬。 */
  pace: number;
  /** 比抓住的地方高了多少，以頁高為 1。 */
  up: number;
  grip: number;
};
type Curve = Omit<Bend, "turned">;
const within = (value: number, most: number) => clamp(value, -most, most);

/** 拖著的時候：手指拉著的地方走在前面，離手指越遠越慢跟上。拉得越快彎得越深；往上帶，下面的角就會先捲起來。 */
export const heldBend = ({ way, pace, up, grip }: Hold): Curve => ({
  curl: way * (1.5 + 0.6 * Math.min(1, pace / 3.5)),
  grip,
  lag: way * 1.35,
  tilt: way * within(up, 0.6) * 2.4,
  rise: within(-up * PAGE_RATIO * 0.55, 0.16),
});

/** 放手之後：沒有手拉著，外緣被空氣擋住，落在後面，最後才輕輕躺平。led 是按按鈕翻的，前半段還有手拉著。 */
export function flightBend(turned: number, speed: number, goal: 0 | 1, led: boolean): Curve {
  const way = goal ? 1 : -1;
  const travelled = goal ? turned : 1 - turned;
  const pulled = led && travelled < 0.3;
  return { curl: way * (pulled ? 1.7 : -1.05 * Math.min(1, Math.abs(speed) / 2.2)), grip: PAGE_RATIO * 0.82, lag: way * (pulled ? 1.2 : 0.45), tilt: 0, rise: 0 };
}

/** 讓彎曲慢慢變過去，不會突然換一個形狀。seconds 是過了多久，lazy 是多久跟上三分之二。還在變就回傳 true。 */
export function easeTo(bend: Bend, goal: Curve, seconds: number, lazy: number) {
  const share = 1 - Math.exp(-seconds / lazy);
  let moving = false;
  for (const key of ["curl", "grip", "lag", "tilt", "rise"] as const) {
    const gap = goal[key] - bend[key];
    if (Math.abs(gap) > 0.004) moving = true;
    bend[key] += gap * share;
  }
  return moving;
}
