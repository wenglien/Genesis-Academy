import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { stripReasoning } from "../app/ai-response.mjs";
import { drawCards, freshDeck, randomIndex, shuffleDeck } from "../app/card-deck.mjs";

test("renders the complete Taiyi curriculum and study tools", async () => {
  const html = (await Promise.all(["page.tsx", "content.ts", "deep-content.ts", "hexagram-details.ts"].map((file) => readFile(new URL(`../app/${file}`, import.meta.url), "utf8")))).join("\n");
  assert.match(html, /太易學堂/);
  assert.match(html, /不只知道名詞，還要會推導/);
  assert.match(html, /選擇你現在要做的事/);
  assert.match(html, /六十四卦全庫/);
  assert.match(html, /本經 · 卦辭/);
  assert.match(html, /卦代表什麼？/);
  assert.match(html, /本課圖解/);
  assert.match(html, /的三步理解/);
  assert.match(html, /這一卦真正難在哪裡/);
  assert.match(html, /放進生活裡怎麼理解/);
  assert.match(html, /從六爻看變化/);
  assert.match(html, /卦辭給的判斷重點/);
  assert.match(html, /最容易誤會什麼/);
  assert.match(html, /今天先做一小步/);
  assert.match(html, /真正學會的三個問題/);
  assert.match(html, /哪些條件已具備、哪些還缺少/);
  assert.match(html, /想深入再看：卦辭、結構與六爻/);
  assert.match(html, /六個階段 · 由下往上/);
  assert.match(html, /這不是無條件的吉凶標籤/);
  assert.match(html, /手機導覽/);
  assert.match(html, /關閉卦象解讀/);
  assert.match(html, /六十四卦牌占習/);
  assert.match(html, /三張牌陣/);
  assert.match(html, /點牌堆抽三次/);
  assert.match(html, /九鳳山 · 瑤台炁道院/);
  assert.match(html, /過去、現在與下一步/);
  assert.match(html, /先用生活語言掌握處境與下一步/);
  assert.match(html, /Web Crypto 公平洗牌/);
  assert.match(html, /綜合測驗/);
  assert.match(html, /36 題 · 六階段/);
  assert.match(html, /做本階段測驗/);
  assert.match(html, /只重練錯題/);
  assert.match(html, /回到第 .* 課複習/);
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

test("provides six complete curriculum-linked quiz groups", async () => {
  const content = await readFile(new URL("../app/content.ts", import.meta.url), "utf8");
  const source = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.equal((content.match(/lessonId: \d+, level: "(?:理解|應用)"/g) ?? []).length, 36);
  assert.equal((content.match(/title: "(?:經典入門|八卦成象|讀卦方法|卦序會通|占筮實務|生活實修)"/g) ?? []).length, 6);
  assert.match(source, /taiyi-quiz-best/);
  assert.match(source, /quizGroups\.findIndex/);
});

test("gives all 64 hexagrams distinct plain-language interpretations", async () => {
  const source = await readFile(new URL("../app/hexagram-details.ts", import.meta.url), "utf8");
  const plain = source.match(/const plainRaw = String\.raw`([\s\S]+?)`;/)?.[1] ?? "";
  const rows = plain.split("\n").filter(Boolean).map((line) => line.split("｜"));
  assert.equal(rows.length, 64);
  assert.equal(new Set(rows.map(([, tension]) => tension)).size, 64);
  assert.equal(new Set(rows.map(([, , scene]) => scene)).size, 64);
  assert.match(plain, /乾卦真正處理的是創造力與時機的張力/);
  assert.match(plain, /未濟不是單純「還沒成功」/);
  assert.match(source, /development: \[/);
  assert.match(source, /把現況寫成/);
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

test("rejects biased uint32 values before choosing a card", () => {
  const values = [0xffffffff, 3];
  assert.equal(randomIndex(10, () => values.shift()), 3);
  assert.equal(values.length, 0);
});

test("keeps mobile navigation touch-friendly and safe-area aware", async () => {
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(css, /bottom: max\(10px, env\(safe-area-inset-bottom\)\)/);
  assert.match(css, /\.mobile-nav button \{ flex: 1;[^}]*min-height: 48px/);
  assert.match(css, /\.line-development > div \{ grid-template-columns: 1fr; \}/);
  assert.match(css, /\.lesson-diagram \{ grid-template-columns: 1fr;/);
  assert.match(css, /\.lesson-diagram ol \{ grid-template-columns: 1fr;/);
  assert.match(css, /\.hexagram-detail\.mobile-open \{ display: block; position: fixed; top: max\(8px, env\(safe-area-inset-top\)\);[^}]*bottom: max\(8px, env\(safe-area-inset-bottom\)\)/);
  assert.match(css, /@media \(max-width: 420px\)[\s\S]*\.hexagram-grid \{ grid-template-columns: repeat\(3/);
  assert.match(css, /\.deck-stage \{ min-height: 0; padding: 24px 12px; \}/);
  assert.match(css, /\.quiz-groups \{ grid-template-columns: repeat\(2, 1fr\); \}/);
  assert.match(css, /\.quiz-options \{ grid-template-columns: 1fr; \}/);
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
  const route = await readFile(new URL("../app/api/interpret/route.ts", import.meta.url), "utf8");
  const client = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(route, /process\.env\.GROQ_API_KEY/);
  assert.match(route, /qwen\/qwen3\.6-27b/);
  assert.match(route, /reasoning_effort: "none"/);
  assert.doesNotMatch(route, /reasoning_format: "hidden"/);
  assert.doesNotMatch(route, /llama-3\.3-70b-versatile/);
  assert.match(route, /AI 解卦尚未啟用/);
  assert.doesNotMatch(client, /GROQ_API_KEY|gsk_/);
});

test("removes model reasoning from the reader-facing answer", () => {
  assert.equal(stripReasoning("<think>private reasoning</think>\n一、整體脈絡"), "一、整體脈絡");
  assert.equal(stripReasoning("orphaned reasoning</think>\n二、現在"), "二、現在");
  assert.equal(stripReasoning("<think>unfinished reasoning"), "");
  assert.equal(stripReasoning("五、一個值得自問的問題"), "五、一個值得自問的問題");
});
