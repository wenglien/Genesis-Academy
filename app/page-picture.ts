import { PAGE_HEIGHT, PAGE_WIDTH } from "./ink";

/** 把一張書頁畫成圖，翻頁時才能跟著紙一起彎。瀏覽器不讓網頁直接拍下自己的畫面，所以照著排好的版面，一個字一個字畫。
 *  只處理書頁用得到的東西：文字、底色、框線、卦畫、筆記線。書頁加了新的樣式，這裡也要加；tests 裡有清單會提醒。 */

type Area = { left: number; top: number; width: number; height: number };

const sides = ["Top", "Right", "Bottom", "Left"] as const;
const seen = (color: string) => color !== "transparent" && !/, 0\)$/.test(color);

export function picturePage(page: HTMLElement, ratio: number, canvas = document.createElement("canvas")): HTMLCanvasElement {
  canvas.width = Math.round(PAGE_WIDTH * ratio);
  canvas.height = Math.round(PAGE_HEIGHT * ratio);
  const context = canvas.getContext("2d", { alpha: false })!;
  const frame = page.getBoundingClientRect();
  const zoom = frame.width / PAGE_WIDTH;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.fillStyle = getComputedStyle(page).backgroundColor;
  context.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);

  /** 畫面座標 → 書頁座標。turn 是倒著印的那一塊的中心：先轉回正的，再連同畫布一起倒過來。 */
  const place = (box: DOMRect, turn: Turned): Area => {
    const area = { left: (box.left - frame.left) / zoom, top: (box.top - frame.top) / zoom, width: box.width / zoom, height: box.height / zoom };
    return turn ? { ...area, left: 2 * turn.x - area.left - area.width, top: 2 * turn.y - area.top - area.height } : area;
  };
  const range = document.createRange();

  function write(text: string, area: Area, style: CSSStyleDeclaration) {
    context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    context.fillStyle = style.color;
    const { fontBoundingBoxAscent: up = 0.88, fontBoundingBoxDescent: down = 0.12 } = context.measureText(text);
    context.fillText(text, area.left, area.top + area.height * up / (up + down));
  }

  function draw(element: Element, turn: Turned) {
    if (element instanceof HTMLCanvasElement) return;
    if (element instanceof SVGSVGElement) {
      for (const bar of element.querySelectorAll("rect")) {
        const { left, top, width, height } = place(bar.getBoundingClientRect(), turn);
        context.fillStyle = getComputedStyle(bar).fill;
        context.beginPath();
        context.roundRect(left, top, width, height, height / 8);
        context.fill();
      }
      return;
    }
    const style = getComputedStyle(element);
    if (style.display === "none") return;
    context.save();
    if (style.transform.startsWith("matrix(-1")) {
      const { left, top, width, height } = place(element.getBoundingClientRect(), null);
      turn = { x: left + width / 2, y: top + height / 2 };
      context.translate(2 * turn.x, 2 * turn.y);
      context.scale(-1, -1);
    }
    const area = place(element.getBoundingClientRect(), turn);
    decorate(context, element, area, style);
    for (const child of element.childNodes) {
      if (child instanceof Element) draw(child, turn);
      else if (child instanceof Text && child.data.trim()) {
        let from = 0;
        for (const char of child.data) {
          range.setStart(child, from);
          range.setEnd(child, from += char.length);
          if (char.trim()) write(char, place(range.getBoundingClientRect(), turn), style);
        }
      }
    }
    // 流程圖的箭頭是用 CSS 加在字後面的，量不到位置，要自己算。
    const after = getComputedStyle(element, "::after");
    if (after.content.startsWith('"') && element.lastChild instanceof Text) {
      range.selectNodeContents(element);
      const text = place(range.getBoundingClientRect(), turn);
      const size = parseFloat(after.fontSize);
      const middle = area.top + area.height / 2;
      write(after.content.slice(1, -1), { left: text.left + text.width + parseFloat(style.columnGap || "0"), top: middle - size, width: size, height: size * 2 }, after);
    }
    context.restore();
  }
  for (const child of page.children) draw(child, null);

  // 靠書脊的陰影，和 .book-page::after 相同。
  const left = page.classList.contains("is-left");
  const shade = context.createLinearGradient(left ? PAGE_WIDTH : 0, 0, left ? 0 : PAGE_WIDTH, 0);
  for (const [stop, color] of gutter) shade.addColorStop(stop, color);
  context.fillStyle = shade;
  context.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);
  return canvas;
}

type Turned = { x: number; y: number } | null;

export const gutter: [number, string][] = [[0, "rgba(80,60,35,.2)"], [0.04, "rgba(80,60,35,.05)"], [0.11, "rgba(80,60,35,0)"]];
/** 筆記線：每 44 一條，和 .book-lines 相同。 */
export const noteLine = { every: 44, from: 42, color: "#ddd4c2" };

function decorate(context: CanvasRenderingContext2D, element: Element, { left, top, width, height }: Area, style: CSSStyleDeclaration) {
  if (element.classList.contains("book-lines")) {
    context.fillStyle = noteLine.color;
    for (let y = noteLine.from; y < height; y += noteLine.every) context.fillRect(left, top + y, width, Math.min(noteLine.every - noteLine.from, height - y));
  }
  const radius = Math.min(parseFloat(style.borderTopLeftRadius) * (style.borderTopLeftRadius.endsWith("%") ? width / 100 : 1), width / 2, height / 2);
  if (seen(style.backgroundColor)) {
    context.fillStyle = style.backgroundColor;
    context.beginPath();
    context.roundRect(left, top, width, height, radius);
    context.fill();
  }
  const lines = sides.map((side) => ({ size: style[`border${side}Style`] === "none" ? 0 : parseFloat(style[`border${side}Width`]), color: style[`border${side}Color`], dotted: style[`border${side}Style`] === "dotted" }));
  if (radius && lines.every(({ size }) => size)) {
    const { size, color } = lines[0];
    context.strokeStyle = color;
    context.lineWidth = size;
    context.beginPath();
    context.roundRect(left + size / 2, top + size / 2, width - size, height - size, Math.max(0, radius - size / 2));
    context.stroke();
    return;
  }
  for (const [side, { size, color, dotted }] of lines.entries()) {
    if (!size || !seen(color)) continue;
    const across = side % 2 === 0;
    const x = side === 1 ? left + width - size : left, y = side === 2 ? top + height - size : top;
    context.fillStyle = color;
    if (dotted) for (let at = 0; at < (across ? width : height); at += size * 2) context.fillRect(across ? x + at : x, across ? y : y + at, size, size);
    else context.fillRect(x, y, across ? width : size, across ? size : height);
  }
}
