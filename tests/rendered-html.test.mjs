import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { drawCards, freshDeck, shuffleDeck } from "../app/card-deck.mjs";

async function render(path = "/", init = {}) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(new Request(`http://localhost${path}`, init), { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } }, { waitUntil() {}, passThroughOnException() {} });
}

test("renders the complete Taiyi curriculum and study tools", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /太易學堂/);
  assert.match(html, /不只知道名詞，還要會推導/);
  assert.match(html, /選擇你現在要做的事/);
  assert.match(html, /六十四卦全庫/);
  assert.match(html, /本經 · 卦辭/);
  assert.match(html, /5 分鐘學會這一卦/);
  assert.match(html, /換到不同情境，怎麼變通/);
  assert.match(html, /真正學會的三個問題/);
  assert.match(html, /哪些條件已具備、哪些還缺少/);
  assert.match(html, /想深入再看：卦辭、結構與六爻/);
  assert.match(html, /六個階段 · 由下往上/);
  assert.match(html, /抓住判斷條件/);
  assert.match(html, /手機導覽/);
  assert.match(html, /關閉卦象解讀/);
  assert.match(html, /六十四卦牌占習/);
  assert.match(html, /三張牌陣/);
  assert.match(html, /點牌堆抽三次/);
  assert.match(html, /九鳳山 · 瑤台炁道院/);
  assert.match(html, /過去、現在與下一步/);
  assert.match(html, /先用生活語言掌握處境與下一步/);
  assert.match(html, /現代學習式抽牌介面/);
  assert.match(html, /綜合測驗/);
  assert.match(html, /四條知識主線/);
  assert.match(html, /原典錨點/);
  assert.match(html, /一步一步推導/);
  assert.match(html, /完整案例/);
  assert.match(html, /精熟檢核/);
  assert.match(html, /三十二組卦對/);
  assert.match(html, /觀之否/);
  assert.match(html, /艮之隨/);
  assert.doesNotMatch(html, /codex-preview|Building your site|react-loading-skeleton/);
});

test("draws three cards one click at a time without replacement", () => {
  const shuffled = shuffleDeck(freshDeck(), () => 0);
  assert.equal(shuffled.length, 64);
  assert.equal(new Set(shuffled).size, 64);
  const cards = [];
  let remaining = shuffled;
  for (let click = 0; click < 3; click++) {
    const [[card], next] = drawCards(remaining, 1);
    cards.push(card);
    remaining = next;
  }
  assert.equal(cards.length, 3);
  assert.equal(new Set(cards).size, 3);
  assert.equal(remaining.length, 61);
  assert.ok(cards.every((card) => !remaining.includes(card)));
});

test("keeps mobile navigation touch-friendly and safe-area aware", async () => {
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(css, /bottom: max\(10px, env\(safe-area-inset-bottom\)\)/);
  assert.match(css, /\.mobile-nav button \{ flex: 1;[^}]*min-height: 48px/);
  assert.match(css, /\.line-development > div \{ grid-template-columns: 1fr; \}/);
  assert.match(css, /\.learning-flow, \.transfer-grid, \.plain-caution,[^{]*\{ grid-template-columns: 1fr; \}/);
  assert.match(css, /\.hexagram-detail\.mobile-open \{ display: block; position: fixed;[^}]*max-height: 88dvh/);
  assert.match(css, /\.oracle-card\.flipped \.oracle-card-inner \{ transform: rotateY\(180deg\); \}/);
  assert.match(css, /\.oracle-card-front > b \{[^}]*font-size: 76px/);
});

test("shows one focused learning view at a time", async () => {
  const source = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(source, /hidden=\{view !== "courses"\}/);
  assert.match(source, /hidden=\{view !== "hexagrams"\}/);
  assert.match(source, /hidden=\{view !== "casting"\}/);
  assert.match(source, /drawnNumbers\.length < 3/);
  assert.match(source, /revealedNumbers\.includes/);
  assert.match(source, /產生 AI 解卦/);
  assert.doesNotMatch(source, /GROQ_API_KEY/);
});

test("keeps Groq credentials on the server", async () => {
  const response = await render("/api/interpret", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: "我現在最需要留意什麼？", cards: [1, 2, 3] }) });
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "AI 解卦尚未啟用。" });
});
