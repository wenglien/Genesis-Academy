import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";
import { busyMessage, stripReasoning, toPlainText } from "../app/ai-response.mjs";
import { dailyPick, dayNumber, streak } from "../app/study-log.mjs";
import { drawCards, freshDeck, randomIndex, shuffleDeck } from "../app/card-deck.mjs";

test("renders the complete Taiyi curriculum and study tools", async () => {
  const html = (await Promise.all(["page.tsx", "home-view.tsx", "hexagram-detail.tsx", "beginner-reader.tsx", "content.ts", "deep-content.ts", "hexagram-details.ts"].map((file) => readFile(new URL(`../app/${file}`, import.meta.url), "utf8")))).join("\n");
  assert.match(html, /有點易思/);
  assert.match(html, /學完十八課/);
  assert.match(html, /六十四卦全庫/);
  assert.match(html, /本經 · 卦辭/);
  assert.match(html, /卦代表什麼？/);
  assert.match(html, /本課圖解/);
  assert.match(html, /的三步理解/);
  assert.match(html, /放進生活裡怎麼理解/);
  assert.match(html, /從六爻看變化/);
  assert.match(html, /最容易誤會什麼/);
  assert.match(html, /六個階段，由下往上讀/);
  assert.match(html, /主要導覽/);
  assert.match(html, /關閉卦象解讀/);
  assert.match(html, /六十四卦牌占習/);
  assert.match(html, /三張牌陣/);
  assert.match(html, /點牌堆抽三次/);
  assert.match(html, /九鳳山 · 瑤台炁道院/);
  assert.match(html, /過去、現在與下一步/);
  assert.match(html, /先用生活語言掌握處境與下一步/);
  assert.match(html, /每次隨機洗牌，不會抽到重複的卦/);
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
  assert.match(source, /quizBest: \{ \[quizGroup\]: quizScore \}/);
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
  const glass = (await read("glass.css")).replace(/\/\*[\s\S]*?\*\//g, "");
  assert.match(glass, /\.glass-bar \{ position: fixed;[^}]*top: var\(--top\)/);
  assert.match(glass, /--top: max\(8px, calc\(env\(safe-area-inset-top\) \+ 2px\)\)/);
  assert.match(glass, /\.glass-bar \{[^}]*max-width: 1140px/, "手機、平板、電腦用同一條玻璃列");
  assert.match(glass, /\.glass-nav \{[^}]*height: 52px; padding: 4px;/, "按鈕高 44");
  assert.match(glass, /\.glass-nav button \{[^}]*min-width: 44px/);
  // iOS 的網址列會收合：手機上固定的東西只能從上緣算起，不能用 bottom 或會變動的高度，否則捲動時會上下跳。
  assert.doesNotMatch(glass.replace("min-height: 100vh", ""), /[^-]bottom: (?!0)|\d(?:d|s|l)?vh/);
  const ask = await read("ask.css");
  assert.match(glass, /\.ask-tab \{ width: 52px; height: 52px;[^}]*border-radius: 50%/);
  assert.match(await read("ask-panel.tsx"), /createPortal\(button, slot\)/, "課程頁的圓鈕放在玻璃列裡，不會自己移動");
  assert.doesNotMatch(ask, /\.(?:ask-tab|lesson-return)[^{]*\{[^}]*[^-]bottom:/);
  for (const file of ["ask.css", "home.css", "glass.css"]) assert.doesNotMatch(await read(file), /(?:^|[;{\s])(?:top|bottom): [^;]*\ddvh/, file);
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
  // 用到才畫：全部藏在背後的話，手機一打開就要處理幾千個元件。
  for (const view of ["paths", "courses", "bagua", "hexagrams", "casting", "cases", "glossary", "quiz", "about"]) assert.match(source, new RegExp(`\\{view === "${view}" && <section`), view);
  assert.match(source, /dynamic\(\(\) => import\("\.\/book-reader"\)/);
  assert.match(source, /dynamic\(\(\) => import\("\.\/ask-panel"\)/);
  assert.match(source, /drawnNumbers\.length < 3/);
  assert.match(source, /revealedNumbers\.includes/);
  assert.match(source, /產生 AI 解卦/);
  assert.doesNotMatch(source, /GROQ_API_KEY/);
});

test("keeps Groq credentials on the server", async () => {
  const route = await readFile(new URL("../app/api/interpret/route.ts", import.meta.url), "utf8");
  const client = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(route, /process\.env\.GROQ_API_KEY/);
  assert.match(await read("groq.ts"), /qwen\/qwen3\.8-27b/);
  for (const file of ["ask-panel.tsx", "page.tsx", "groq.ts", "ask.ts"]) assert.doesNotMatch(await read(file), /GROQ_API_KEY/, file);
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

test("shows the AI answer without Markdown marks", () => {
  assert.equal(toPlainText("## 一、整體脈絡\n1. **過去（需卦）：等待**\n*   **需**提供準備\n- 小行動"), "一、整體脈絡\n1. 過去（需卦）：等待\n・需提供準備\n・小行動");
  assert.equal(toPlainText("3 * 4 = 12"), "3 * 4 = 12");
});

test("tells readers how long to wait when the AI is rate limited", () => {
  assert.match(busyMessage("12.4"), /13 秒/);
  assert.match(busyMessage("2"), /5 秒/);
  assert.match(busyMessage(null), /60 秒/);
  assert.match(busyMessage("3600"), /今天的 AI 解讀額度/);
});

test("keeps every divination scenario complete and its changing line correct", async () => {
  const { scenarios } = await load("scenarios.ts");

  assert.equal(scenarios.length, 12);
  scenarios.forEach((item, index) => {
    const { hexagram, line, lineText, becomes } = item.cast;
    const lines = [...codeOf(hexagram)];
    const yang = lines[line - 1] === "1";
    lines[line - 1] = yang ? "0" : "1";
    assert.equal(item.id, index + 1);
    assert.equal(lines.join(""), codeOf(becomes), `${item.title} 之卦不符`);
    const digit = yang ? "九" : "六";
    const label = line === 1 ? `初${digit}` : line === 6 ? `上${digit}` : `${digit}${"二三四五"[line - 2]}`;
    assert.ok(lineText.startsWith(`${label}：`), `${item.title} 爻名不符`);
    assert.equal(item.steps.length, 3);
    for (const step of item.steps) {
      assert.equal(new Set(step.options.map((option) => option.text)).size, 3);
      assert.ok(step.options.every((option) => option.feedback));
      step.options.forEach((option, option_) => assert.equal(option.feedback.startsWith("對。"), option_ === step.answer, `${item.title}：${step.prompt}`));
    }
    assert.equal(new Set(item.steps.map((step) => step.answer)).size, 3, `${item.title} 正解位置重複`);
    assert.ok(item.lessons.every((id) => lessons[id - 1]));
  });
  assert.match(scenarios.find((item) => item.topic === "情緒危機").boundary, /1925.*1995.*1980/);
  assert.match(scenarios.find((item) => item.topic === "健康").boundary, /不建議用藥或停藥/);
});

test("counts study streaks by local calendar day", () => {
  const today = dayNumber(new Date(2026, 11, 25, 23, 59));
  assert.equal(today, dayNumber(new Date(2026, 11, 25, 0, 1)));
  assert.equal(dayNumber(new Date(2026, 11, 26)), today + 1);
  assert.equal(streak([], today), 0);
  assert.equal(streak([today - 2, today - 1, today], today), 3);
  assert.equal(streak([today - 2, today - 1], today), 2);
  assert.equal(streak([today - 3, today], today), 1);
  assert.equal(streak([today - 2], today), 0);
  assert.equal(dailyPick(-1, 12), 11);
});

test("opens hexagram details at the same width where CSS hides them", async () => {
  const source = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  const hiddenAt = css.slice(0, css.indexOf(".hexagram-detail { display: none; }")).match(/@media \(max-width: (\d+)px\)/g).at(-1).match(/\d+/)[0];
  assert.match(source, new RegExp(`matchMedia\\("\\(max-width: ${hiddenAt}px\\)"\\)`));
});

const read = (file) => readFile(new URL(`../app/${file}`, import.meta.url), "utf8");

// Node 22 需加旗標才能直接載入 TypeScript，因此用專案內的編譯器轉換；相依的模組一併內嵌。
const toUrl = async (file) => {
  let { outputText } = ts.transpileModule(await read(file), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  for (const [statement, name] of [...outputText.matchAll(/from "\.\/([\w-]+)"/g)]) outputText = outputText.replace(statement, `from "${await toUrl(`${name}.ts`)}"`);
  return `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`;
};
const load = async (file) => import(await toUrl(file));

const { hexagrams, lessons, trigrams } = await load("content.ts");
const codeOf = (number) => [hexagrams[number - 1].lower, hexagrams[number - 1].upper].map((name) => trigrams.find((item) => item.name === name).code).join("");

test("pairs every course with a short plain-language lesson", async () => {
  const { beginnerLessons, stageNames } = await load("beginner-lessons.ts");
  assert.equal(beginnerLessons.length, lessons.length);
  assert.equal(stageNames.length, new Set(lessons.map((lesson) => lesson.stage)).size);
  assert.equal(new Set(beginnerLessons.map((lesson) => lesson.hexagram)).size, lessons.length);
  for (const lesson of beginnerLessons) {
    assert.equal(lesson.points.length, 3, lesson.title);
    assert.ok(lesson.answer.length <= 45, `${lesson.title} 的一句話太長`);
    for (const { body } of [...lesson.points, lesson.example]) assert.ok(body.length <= 110, `${lesson.title} 有一段太長：${body.length} 字`);
    assert.equal(new Set(lesson.check.options).size, 3);
    assert.ok(lesson.check.answer >= 0 && lesson.check.answer < 3 && lesson.check.why && lesson.task && lesson.words.length);
  }
});

test("draws every labelled figure in the lessons correctly", async () => {
  const { beginnerLessons } = await load("beginner-lessons.ts");
  const { deeperLessons } = await load("deeper-lessons.ts");
  let checked = 0;
  for (const [index, lesson] of beginnerLessons.entries()) {
    const { why, walk } = deeperLessons[index];
    for (const figure of [lesson.figure, lesson.example.figure, ...lesson.points.map((point) => point.figure), why.figure, walk.figure]) {
      for (const { code, label, hot = [] } of figure?.items ?? []) {
        assert.ok(hot.every((line) => line >= 1 && line <= code.length), label);
        const words = label.replace(/^這是|卦$/g, "").split(" ");
        if (code.length === 6) {
          const hexagram = hexagrams.find((item) => words.includes(item.name));
          if (hexagram) { assert.equal(code, codeOf(hexagram.number), `${lesson.title}：${label}`); checked++; }
        }
        if (code.length === 3) {
          const trigram = trigrams.find((item) => words.includes(item.name));
          if (trigram) { assert.equal(code, trigram.code, `${lesson.title}：${label}`); checked++; }
        }
      }
    }
  }
  assert.ok(checked >= 75, `只核對到 ${checked} 個圖`);
});

test("gives every lesson a complete deeper part", async () => {
  const { deeperLessons } = await load("deeper-lessons.ts");
  assert.equal(deeperLessons.length, lessons.length);
  for (const { why, text, walk, myths, tests } of deeperLessons) {
    assert.ok(why.body.length >= 3 && text.words.length >= 2 && text.plain && text.insight && walk.steps.length >= 3 && walk.result && myths.length === 2, why.title);
    for (const paragraph of [...why.body, ...walk.steps.map((step) => step.body)]) assert.ok(paragraph.length <= 110, `${why.title} 有一段太長`);
    assert.equal(tests.length, 2);
    assert.notEqual(tests[0].answer, tests[1].answer, `${why.title} 正解位置重複`);
    for (const { q, options, answer } of tests) options.forEach((option, index) => assert.equal(option.feedback.startsWith("對。"), index === answer, q));
  }
});

test("quotes hexagram texts in the deeper lessons the same way as the hexagram library", async () => {
  const { deeperLessons } = await load("deeper-lessons.ts");
  const { hexagramDetails } = await load("hexagram-details.ts");
  const plain = (value) => value.replace(/[^\p{Script=Han}]/gu, "").replaceAll("於", "于");
  let checked = 0;
  for (const { text } of deeperLessons) {
    const name = text.source.match(/^《周易．(.+)卦》(?:卦辭|大象傳)$/)?.[1];
    if (!name) continue;
    const detail = hexagramDetails[hexagrams.find((item) => item.name === name).number - 1];
    assert.ok(plain(detail.judgment + detail.image).includes(plain(text.quote)), text.quote);
    checked++;
  }
  assert.ok(checked >= 2);
});

test("leaves every page reachable from the home page or its tabs", async () => {
  const page = await read("page.tsx");
  const home = await read("home-view.tsx");
  for (const action of ["onLesson", "onHexagram", "onScenario", "onCasting", "onHexagrams", "onBook", "onSignIn"]) {
    assert.match(home, new RegExp(`onClick=\\{(?:\\(\\) => )?${action}\\b`), action);
    assert.match(page, new RegExp(`${action}=\\{`), action);
  }
  const related = page.match(/const relatedViews[^;]+;/)[0];
  for (const view of ["paths", "quiz", "bagua", "glossary", "cases"]) assert.match(related, new RegExp(`"${view}"`));
  assert.match(page, /show\("about"\)/);
});

test("draws the learner's own hexagram from the six stages", async () => {
  const { growth, learningGua } = await load("learning-gua.ts");
  const { hexagrams, lessons } = await load("content.ts");
  const name = (number) => hexagrams[number - 1].name;
  // 照順序學，會依次經過十二消息卦裡陽氣漸長的七個卦。
  assert.deepEqual(growth.map(name), ["坤", "復", "臨", "泰", "大壯", "夬", "乾"]);
  const upTo = (count) => learningGua(lessons.slice(0, count).map(({ id }) => id));
  assert.deepEqual(upTo(0).lines.map(({ lessons: ids }) => ids.length), [4, 4, 4, 2, 3, 1]);
  const seen = [name(upTo(0).now)];
  for (let count = 1; count <= 18; count++) { const now = name(upTo(count).now); if (now !== seen.at(-1)) seen.push(now); }
  assert.deepEqual(seen, growth.map(name));
  assert.equal(upTo(3).nextLesson, 4);
  assert.equal(name(upTo(3).now), "坤", "整個階段學完，線才接起來");
  assert.deepEqual([upTo(9).current, upTo(9).nextLesson, name(upTo(9).now), name(upTo(9).becomes)], [2, 10, "臨", "泰"]);
  assert.deepEqual([upTo(18).current, upTo(18).nextLesson, upTo(18).becomes], [null, null, null]);
  // 跳著學也要是一個真的卦：先學完第三階段，只有第三條是陽線，是謙。
  assert.equal(name(learningGua([9, 10, 11, 12]).now), "謙");
  assert.equal(learningGua([9, 10, 11, 12]).nextLesson, 1);
});

test("keeps the home page gentle", async () => {
  const { scenarios } = await load("scenarios.ts");
  const home = await read("home-view.tsx");
  // 對方提到不想活的那一題，不能隨機出現在首頁當引言。
  const crisis = scenarios.filter(({ quote }) => /活著|不想活|死/.test(quote));
  assert.deepEqual(crisis.map(({ topic }) => topic), ["情緒危機"]);
  assert.match(home, /scenarios\.filter\(\(\{ topic \}\) => topic !== "情緒危機"\)/);
  // 日曆用大象的行動建議，不用可能很嚇人的爻辭，也說清楚不是占卜。
  assert.match(home, /\{detail\.image\}/);
  assert.doesNotMatch(home, /detail\.lines/);
  assert.match(home, /不是占卜結果/);
  const { hexagramDetails } = await load("hexagram-details.ts");
  for (const { image, imagePlain } of hexagramDetails) { assert.ok(image.length <= 40 && imagePlain.length > 8, image); assert.doesNotMatch(imagePlain, /凶|屍|血/); }
});

test("draws every trigram scene and gives every scenario topic an icon", async () => {
  const scenery = await read("scenery.tsx");
  for (const { name } of trigrams) assert.match(scenery, new RegExp(`\\n  ${name}: <>`), name);
  const icons = await read("icons.tsx");
  const known = new Set([...icons.slice(0, icons.indexOf("} as const")).matchAll(/^ {2}(\w+): "/gm)].map((match) => match[1]));
  const { scenarios } = await load("scenarios.ts");
  for (const { topic } of scenarios) assert.ok(known.has(icons.match(new RegExp(`${topic}: "(\\w+)"`))?.[1]), topic);
  // 導覽與入口不再用文字符號充當圖示。
  assert.doesNotMatch(await read("page.tsx"), /<span>[⌂冊䷀◎問字✓]<\/span>/u);
});

test("keeps secondary text readable and respects reduced motion", async () => {
  const css = await read("globals.css");
  const luminance = (hex) => hex.match(/../g).map((part) => parseInt(part, 16) / 255).map((value) => value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
  const muted = luminance(css.match(/--muted: #(\w{6})/)[1]);
  for (const surface of ["f3efe5", "fbf9f3", "e9e3d7"]) assert.ok((luminance(surface) + 0.05) / (muted + 0.05) >= 4.5, surface);
  assert.match(css, /prefers-reduced-motion: reduce[^\n]*animation: none/);
});

test("lays the whole course out as a book with stable page ids", async () => {
  const { bookPages, hexagramPage, lessonPage, pageOf, spreadOf, turnFrom } = await load("book-outline.ts");
  const last = bookPages.length - 1;
  assert.equal(new Set(bookPages.map((page) => page.id)).size, bookPages.length);
  assert.ok(last % 2 === 1, "封底要落在左邊");
  // 每一課、每一卦都從左頁開始。
  for (const lesson of lessons) assert.ok(lessonPage(lesson.id) % 2 === 1, lesson.title);
  for (const { number, name } of hexagrams) assert.ok(hexagramPage(number) % 2 === 1, name);
  // 筆記用這些 id 保存，改名會讓使用者的筆記消失。
  for (const id of ["preface", "wish", "lesson-1-open", "lesson-18-note-2", "hexagram-1-read", "hexagram-64-lines", "glossary-1"]) assert.ok(pageOf(id) > 0, id);
  assert.deepEqual([spreadOf(0), spreadOf(1), spreadOf(2), spreadOf(last)], [[null, 0], [1, 2], [1, 2], [last, null]]);
  for (const spread of [true, false]) {
    let page = 0;
    const seen = new Set();
    while (!seen.has(page)) { for (const side of spread ? spreadOf(page) : [page]) if (side !== null) seen.add(side); const next = turnFrom(page, 1, spread); if (next === page) break; page = next; }
    assert.equal(seen.size, bookPages.length, "往後翻要能看到每一頁");
    while (page) { const next = turnFrom(page, -1, spread); assert.ok(next < page); page = next; }
  }
});

test("keeps handwriting intact through erasing, backup and restore", async () => {
  const { addPoint, makeBackup, mergeInk, readBackup, touchesStroke } = await load("ink.ts");
  const stroke = { tool: "pen", color: 1, size: 0, points: [] };
  assert.equal(addPoint(stroke, 10.04, 10, 0.512), true);
  assert.equal(addPoint(stroke, 10.2, 10, 0.5), false);
  assert.equal(addPoint(stroke, 110, 10, 0.5), true);
  assert.deepEqual(stroke.points, [10, 10, 0.51, 110, 10, 0.5]);
  assert.equal(touchesStroke(stroke, 60, 14, 9), true);
  assert.equal(touchesStroke(stroke, 60, 40, 9), false);
  assert.equal(touchesStroke({ ...stroke, points: [5, 5, 0.5] }, 5, 9, 9), true);

  const other = { ...stroke, color: 2 };
  const ink = { "lesson-1-open": [stroke], wish: [] };
  const restored = readBackup(makeBackup(ink));
  assert.deepEqual(restored, { "lesson-1-open": [stroke] });
  assert.deepEqual(mergeInk(ink, restored), {}, "重複還原不會多出筆畫");
  assert.deepEqual(mergeInk({ "lesson-1-open": [other] }, restored), { "lesson-1-open": [other, stroke] });
  for (const bad of ["", "[]", "{}", '{"kind":"taiyi-book-notes"}', '{"kind":"taiyi-book-notes","pages":{"wish":[{"tool":"pen","color":9,"size":0,"points":[1,2,3]}]}}', '{"kind":"taiyi-book-notes","pages":{"wish":[{"tool":"pen","color":0,"size":0,"points":[1,2]}]}}']) assert.throws(() => readBackup(bad), /不是有點易思的筆記備份檔/, bad);
});

test("never lets the screen size change the layout under saved handwriting", async () => {
  const css = await read("book.css");
  for (const [block] of css.matchAll(/@media[\s\S]*?\n?\}\s*\}/g)) assert.doesNotMatch(block, /book-page|book-body/);
  assert.match(css, /\.book-page \{[^}]*width: 720px; height: 900px/);
  assert.match(css, /\.book-stage \{[^}]*touch-action: none/);
  assert.match(await read("layout.tsx"), /native\.css";\nimport "\.\/book\.css";\nimport "\.\/apple\.css"/);
});

test("syncs handwriting stroke by stroke so devices never overwrite each other", async () => {
  const { applyChange, decodeStroke, encodeStroke, strokeId } = await load("ink.ts");
  const make = (x, tool = "pen") => ({ tool, color: 1, size: 2, points: [x, 20.3, 0.51, Math.round(x * 10 + 47) / 10, 18.9, 0.07, Math.round(x * 10 - 32) / 10, 900, 1] });
  const [a, b, c, d] = [make(10), make(20.1), make(30.3, "marker"), make(-4.4)];
  for (const stroke of [a, b, c, d]) {
    assert.deepEqual(decodeStroke(encodeStroke(stroke)), stroke);
    assert.equal(strokeId(structuredClone(stroke)), strokeId(stroke));
  }
  assert.equal(new Set([a, b, c, d].map(strokeId)).size, 4);
  // 編號已經存在使用者的帳號裡，算法改了會讓所有筆跡重複一份。
  assert.equal(encodeStroke(a), "pen 1 2 100 203 51 47 -14 -44 -79 8811 93");
  assert.equal(strokeId(a), "17xzlcx2mkfzcodkw25qxj");
  for (const bad of ["", "pen", "pen 1 2", "pen 9 0 1 1 1", "pen 1 2 1 1", "brush 1 2 1 1 1", "pen 1 2 1 1 1;", "pen 1 2 NaN 1 1", "pen 1.5 2 1 1 1"]) assert.equal(decodeStroke(bad), null, bad);

  const copy = (strokes) => structuredClone(strokes);
  // 這台擦掉 a、寫了 c；同時別台寫了 d：結果要是 b、c、d。
  assert.deepEqual(applyChange(copy([a, b, d]), [a, b], [b, c]), [b, d, c]);
  // 復原自己的 c，不影響別台的 d。
  assert.deepEqual(applyChange(copy([b, d, c]), [b, c], [b]), [b, d]);
  // 別台已經擦掉的，不會因為這台寫了別的而跑回來；重做一次也不會多一筆。
  assert.deepEqual(applyChange([b], [a, b], [a, b, c]), [b, c]);
  assert.deepEqual(applyChange(copy([b, c]), [b], [b, c]), [b, c]);
});

test("only ever adds to the production database when deploying", async () => {
  const schema = (await readFile(new URL("../db/schema.sql", import.meta.url), "utf8")).replace(/--.*/g, "");
  for (const statement of schema.split(";").map((item) => item.trim()).filter(Boolean)) assert.match(statement, /^create (?:table|index) if not exists /, statement);
  assert.match(await readFile(new URL("../package.json", import.meta.url), "utf8"), /"vercel-build": "node scripts\/migrate\.mjs && next build"/);
  // 金鑰只能出現在伺服器端。
  for (const file of ["page.tsx", "book-reader.tsx", "use-account.ts", "use-ink.ts", "ink-store.ts"]) assert.doesNotMatch(await read(file), /_SECRET|DATABASE_URL|from "\.\/auth"/, file);
});

test("carries the full original text and a plain reading for all 384 lines", async () => {
  const { hexagramTexts } = await load("hexagram-lines.ts");
  assert.equal(hexagramTexts.length, 64);
  const readings = new Set();
  hexagramTexts.forEach(({ zhuyin, judgmentPlain, imagePlain, lines, extra }, index) => {
    const { name } = hexagrams[index];
    const code = codeOf(index + 1);
    assert.match(zhuyin, /^[ㄅ-ㄩ]+[ˊˇˋ]?(?: [ㄅ-ㄩ]+[ˊˇˋ]?)?$/, name);
    assert.equal(zhuyin.split(" ").length, name.length, `${name} 的注音字數`);
    assert.ok(judgmentPlain && imagePlain, name);
    // 爻名必須和卦畫一致：陽爻稱九，陰爻稱六。
    assert.deepEqual(lines.map((line) => line.name), [...code].map((value, at) => { const digit = value === "1" ? "九" : "六"; return at === 0 ? `初${digit}` : at === 5 ? `上${digit}` : `${digit}${"二三四五"[at - 1]}`; }), name);
    assert.equal(extra?.name, { 乾: "用九", 坤: "用六" }[name]);
    for (const { name: label, text, plain } of extra ? [...lines, extra] : lines) {
      assert.match(text, /[。？]$/u, `${name}${label}`);
      assert.match(plain, /[。？]$/u, `${name}${label}`);
      assert.ok(plain.length <= 50, `${name}${label} 白話太長`);
      // 原文說凶，白話不能漏掉；原文沒說，白話也不能自己加。
      assert.equal(plain.includes("凶"), text.includes("凶"), `${name}${label} 的「凶」不一致：${text}｜${plain}`);
      readings.add(plain);
    }
  });
  assert.ok(readings.size >= 380, `白話重複太多：${readings.size}`);
});

test("quotes changing lines in the scenarios exactly as the hexagram library does", async () => {
  const { scenarios } = await load("scenarios.ts");
  const { hexagramTexts } = await load("hexagram-lines.ts");
  const han = (text) => text.replace(/[^\p{Script=Han}]/gu, "");
  for (const { title, cast } of scenarios) {
    const { name, text } = hexagramTexts[cast.hexagram - 1].lines[cast.line - 1];
    assert.equal(han(cast.lineText), han(name + text), title);
  }
});

test("links every hexagram to its reversed, inverted and nuclear hexagrams", async () => {
  const { relationsOf } = await load("hexagram-relations.ts");
  const names = (number) => Object.fromEntries(relationsOf(number).map(({ kind, number: other }) => [kind, hexagrams[other - 1].name]));
  assert.deepEqual(names(3), { 綜卦: "蒙", 錯卦: "鼎", 互卦: "剝" });
  assert.deepEqual(names(1), { 錯卦: "坤" });
  assert.deepEqual(names(63), { 綜卦: "未濟", 錯卦: "未濟", 互卦: "未濟" });
  for (const { number } of hexagrams) for (const { kind, number: other } of relationsOf(number)) if (kind !== "互卦") assert.equal(relationsOf(other).find((item) => item.kind === kind).number, number);
});

test("shows every glossary term in exactly one group", async () => {
  const { glossary, glossaryGroups } = await load("content.ts");
  assert.deepEqual(glossaryGroups.flatMap(({ terms }) => terms).sort(), glossary.map(([term]) => term).sort());
});

test("bundles a glyph for every character so pages wrap the same on every device", async () => {
  const css = await read("fonts.css");
  const covered = new Set();
  for (const [, from, to = from] of css.matchAll(/U\+([0-9A-F]+)(?:-([0-9A-F]+))?/g)) for (let code = parseInt(from, 16); code <= parseInt(to, 16); code++) covered.add(String.fromCodePoint(code));
  const missing = new Set();
  for (const file of ["content.ts", "deep-content.ts", "beginner-lessons.ts", "deeper-lessons.ts", "scenarios.ts", "hexagram-details.ts", "hexagram-lines.ts", "book-pages.tsx", "book-outline.ts", "page.tsx", "hexagram-detail.tsx"]) for (const char of await read(file)) if (/\p{Script=Han}/u.test(char) && !covered.has(char)) missing.add(char);
  for (const file of ["privacy/page.tsx", "terms/page.tsx"]) for (const [heading] of (await read(file)).matchAll(/<h[12]>[^<]+|title="[^"]+"/g)) for (const char of heading) if (char.codePointAt(0) > 0x2e7f && !covered.has(char)) missing.add(char);
  assert.deepEqual([...missing], [], "缺字，請重跑 scripts/build-font.py");
  assert.match(await read("book.css"), /\.book-page :is\(cite, small, footer\) \{ font-family: inherit; \}/);
});

test("draws a stroke as one smooth closed outline", async () => {
  const { traceStroke } = await load("ink.ts");
  const record = () => { const calls = []; return { calls, ...Object.fromEntries(["moveTo", "lineTo", "quadraticCurveTo", "arc", "closePath"].map((name) => [name, (...args) => calls.push([name, ...args])])) }; };
  const trace = (points, tool = "pen") => { const outline = record(), joints = record(); traceStroke({ tool, color: 0, size: 1, points }, outline, joints); return { outline: outline.calls, joints: joints.calls }; };
  const dot = trace([50, 50, 0.5]);
  assert.deepEqual(dot.outline.map(([name]) => name), ["moveTo", "arc"]);
  assert.deepEqual(trace([]).outline, []);
  const line = trace(Array.from({ length: 20 }, (_, index) => [100 + index * 3, 200, 0.5]).flat());
  assert.equal(line.joints.length, 0);
  assert.equal(line.outline.at(-1)[0], "closePath");
  // 筆尖不能落後：最後一點一定畫到。
  assert.ok(line.outline.some(([name, x, y]) => name === "arc" && x === 157 && y === 200));
  // 直角轉彎要補圓角；所有數字都要有效，重疊的點也一樣。
  const corner = trace([[10, 10], [40, 10], [40, 10], [40, 40]].flatMap(([x, y]) => [x, y, 0]));
  assert.ok(corner.joints.length > 0);
  for (const [, ...values] of [...corner.outline, ...corner.joints]) for (const value of values) assert.ok(typeof value === "boolean" || Number.isFinite(value));
});

test("turns a page with the finger and settles it naturally", async () => {
  const { dragSpan, fingerSpeed, progressAt, restingAt, settlesForward, springStep, turnedAt } = await load("page-turn.ts");
  for (const value of [0, 0.1, 0.5, 0.9, 1]) assert.ok(Math.abs(progressAt(turnedAt(value)) - value) < 1e-9);
  // 攤開兩頁：從右頁外緣拖到左頁外緣，剛好翻完。
  assert.equal(2 / dragSpan(1, true, true), 1);
  assert.equal(2 / dragSpan(-1, false, true), 1);
  // 一次一頁：拖到書脊時書頁剛好立起來。
  assert.equal(0.9 / dragSpan(0.9, true, false), 0.5);
  assert.equal(restingAt(false, false), 0.5);
  // 慢慢拖一點會彈回，拖得夠遠才翻；甩得快就照方向，往回甩也算取消。
  for (const spread of [true, false]) {
    assert.equal(settlesForward(0.1, 0, true, spread), false);
    assert.equal(settlesForward(0.45, 0, true, spread), true);
    assert.equal(settlesForward(0.05, -600, true, spread), true);
    assert.equal(settlesForward(0.45, 600, true, spread), false);
    assert.equal(settlesForward(restingAt(false, spread) - 0.05, 0, false, spread), true);
    assert.equal(settlesForward(0.1, 0, false, spread), false);
  }
  assert.equal(fingerSpeed([{ x: 100, at: 0 }, { x: 60, at: 50 }, { x: 20, at: 100 }], 105), -800);
  assert.equal(fingerSpeed([{ x: 100, at: 0 }, { x: 20, at: 100 }], 300), 0, "停住再放手不算甩");
  // 彈簧會停在終點，不會衝過頭，也不會拖太久。
  for (const [from, speed, goal] of [[0, 0, 1], [1, 0, 0], [0.4, 6, 1], [0.6, -6, 0], [0.5, -6, 1]]) {
    let turned = from, velocity = speed, done = false, time = 0;
    while (!done && time < 3) { [turned, velocity, done] = springStep(turned, velocity, goal, 1 / 60, 95); time += 1 / 60; assert.ok(turned > -0.4 && turned < 1.4); }
    assert.equal(turned, goal);
    assert.ok(time < 1, `${from}→${goal} 花了 ${time} 秒`);
  }
});

test("merges study progress from several devices without losing any", async () => {
  const { cleanProgress, emptyProgress, hasProgress, mergeProgress, sameProgress } = await load("progress.ts");
  const phone = { completed: [1, 2], deeper: [1], quizBest: { 0: 4, 1: 6 }, practiceBest: { 3: 1 }, studyDays: [20800, 20801], review: { q1: [0, 20802, 5000], c3: [2, 20810, 9000] } };
  const tablet = { completed: [2, 5], deeper: [], quizBest: { 0: 5, 1: 2 }, practiceBest: { 3: 3, 4: 2 }, studyDays: [20801, 20803], review: { q1: [1, 20806, 7000], c3: [0, 20803, 8000], "d2-1": [0, 20804, 7000] } };
  const both = { completed: [1, 2, 5], deeper: [1], quizBest: { 0: 5, 1: 6 }, practiceBest: { 3: 3, 4: 2 }, studyDays: [20800, 20801, 20803], review: { q1: [1, 20806, 7000], c3: [2, 20810, 9000], "d2-1": [0, 20804, 7000] } };
  assert.deepEqual(mergeProgress(phone, tablet), both);
  assert.ok(sameProgress(mergeProgress(tablet, phone), both), "順序不影響結果");
  assert.ok(sameProgress(mergeProgress(both, phone), both), "重複合併不會變");
  assert.ok(sameProgress(cleanProgress(JSON.parse(JSON.stringify(both))), both));
  assert.equal(hasProgress(emptyProgress), false);
  assert.equal(hasProgress(phone), true);
  // 看不懂或超出範圍的內容一律丟掉。
  for (const bad of [null, 5, "x", [], { completed: "1" }, { completed: [0, 19, 1.5, "2", null], deeper: {}, quizBest: { 9: 6, 0: 7, a: 1 }, practiceBest: { 0: 1, 13: 1, 1: -1 }, studyDays: [-1, 5, 1e9], review: { x1: [0, 1, 1], q1: [5, 1, 1], q2: [0, 1], q3: "a", "d1-1": [0, -1, 1], __proto__: [0, 1, 1] } }]) assert.deepEqual(cleanProgress(bad), emptyProgress, JSON.stringify(bad));
});

test("offers sign-in outside the book and keeps account data apart", async () => {
  const page = await read("page.tsx");
  assert.match(page, /<AccountCard account=\{account\} \/>/);
  assert.match(page, /needsSignIn && <b>登入<\/b>/, "寬度夠的時候要看得到「登入」兩個字");
  assert.match(await read("progress-store.ts"), /taiyi-progress-\$\{userId\}/);
  // 診斷資訊只能有變數名稱，不能有內容。
  assert.match(await read("auth.ts"), /filter\(\(\[, value\]\) => !value\)\.map\(\(\[name\]\) => name\)/);
});

test("applies the Apple design only on iPhone, iPad and Mac", async () => {
  const { appleScript } = await load("apple-script.ts");
  const run = (platform, maxTouchPoints, textSize = 17, hash = "") => {
    const root = { dataset: {}, style: { setProperty: (name, value) => { root[name] = value; } }, appendChild: () => {} };
    const metas = [];
    const document = { documentElement: root, createElement: () => ({ style: {}, remove: () => {} }), head: { prepend: (meta) => metas.push(meta) } };
    new Function("navigator", "document", "getComputedStyle", "location", appleScript)({ platform, maxTouchPoints }, document, () => ({ fontSize: `${textSize}px` }), { hash });
    if (hash) return "arriving" in root.dataset;
    return { kind: root.dataset.apple, type: root["--type"], metas: metas.length };
  };
  assert.deepEqual(run("iPhone", 5), { kind: "iphone", type: "1.000", metas: 2 });
  assert.equal(run("MacIntel", 5).kind, "ipad", "iPadOS 會自稱是 Mac");
  assert.equal(run("iPad", 5).kind, "ipad");
  assert.deepEqual(run("MacIntel", 0), { kind: "mac", type: undefined, metas: 2 });
  assert.equal(run("iPhone", 5, 23).type, "1.350", "文字放大有上限");
  // 直接打開某一頁時，先不要閃過首頁；其他裝置也一樣。
  assert.equal(run("iPhone", 5, 17, "#/lesson/3"), true);
  assert.equal(run("Linux armv8l", 5, 17, "#/courses"), true);
  assert.equal(run("iPhone", 5, 17, "#"), false);
  for (const other of ["Win32", "Linux armv8l", "Linux x86_64", ""]) assert.deepEqual(run(other, 5), { kind: undefined, type: undefined, metas: 0 }, other);
});

test("keeps every Apple style scoped and never touches the book page layout", async () => {
  const css = (await read("apple.css")).replace(/\/\*[\s\S]*?\*\//g, "").replace(/@keyframes [^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "");
  const selectors = [...css.matchAll(/([^{}]+)\{/g)].map(([, selector]) => selector.trim()).filter((selector) => !selector.startsWith("@"));
  assert.ok(selectors.length > 120);
  for (const selector of selectors) assert.match(selector, /^\[data-(?:apple|glide)/, selector);
  // 書頁裡只能還原顏色與字型，不能改尺寸或間距，否則手寫筆跡會對不準。
  for (const [, selector, body] of css.matchAll(/([^{}]*\.book-page[^{}]*)\{([^}]*)\}/g)) assert.doesNotMatch(body, /(?:^|[;\s])(?:font-size|line-height|width|height|margin|padding|gap|display|position|inset)\s*:/, selector);
  // 其他裝置沒有定義 --a-* 色票，一律用原本的顏色。
  for (const file of ["globals.css", "practice.css", "visuals.css", "refine.css", "native.css", "book.css"]) for (const [use] of (await read(file)).matchAll(/var\(--a-[a-z0-9-]+\)/g)) assert.fail(`${file} 的 ${use} 沒有預設顏色`);
});

test("draws 小點 from one taiji and keeps every logo file up to date", async () => {
  const logo = await import("../scripts/build-logo.mjs"), { body, face, moods, palette } = await import("../app/mascot.mjs");
  // 首頁背景的八卦軌道：卦名與卦畫要和教材一致；先天八卦裡，相對的兩卦陰陽完全相反。
  for (const [name, code] of logo.bagua) assert.equal(code, trigrams.find((item) => item.name === name).code, name);
  assert.deepEqual(logo.bagua.map(([name]) => name), ["乾", "巽", "坎", "艮", "坤", "震", "離", "兌"]);
  logo.bagua.forEach(([name, code], index) => assert.equal([...logo.bagua[(index + 4) % 8][1]].map((line) => line === "1" ? "0" : "1").join(""), code, name));
  const files = { "mark.svg": logo.mark(), "ask.svg": logo.ask(), "icon.svg": logo.icon(), "favicon.svg": logo.favicon(), "orbits.svg": logo.orbits(), "lockup.svg": logo.lockup("light"), "lockup-dark.svg": logo.lockup("dark") };
  for (const [file, svg] of Object.entries(files)) assert.equal(await readFile(new URL(`../public/brand/${file}`, import.meta.url), "utf8"), svg, `${file} 不是最新的，請重跑 scripts/build-logo.mjs`);
  // 陽（淺色）的眼睛是深色，陰（深色）的眼睛是淺色。
  assert.match(face("hi"), new RegExp(`cx="-38"[^>]*fill="${palette.green}"[^]*cx="38"[^>]*fill="${palette.cream}"`));
  for (const mood of moods) assert.match(body(mood), /class="arm-left"[^]*class="arm-right"[^]*class="eyes"/, mood);
  for (const file of ["layout.tsx", "manifest.ts"]) for (const [, path] of (await read(file)).matchAll(/"(\/brand\/[^"]+)"/g)) assert.ok((await readFile(new URL(`../public${path}`, import.meta.url))).length > 500, path);

  // 動作只做幾次就停；情境練習談的是別人的難處，不讓小點跳出來歡呼。
  const css = await read("mascot.css"), practice = await read("scenario-practice.tsx");
  assert.doesNotMatch(css, /infinite/);
  assert.match(css, /prefers-reduced-motion: reduce[^]*animation: none !important/);
  assert.match(practice, /<Options options=\{current\.options\}(?![^/]*cheer)/);
  assert.doesNotMatch(await read("care.tsx"), /Mascot/);
});

test("publishes a privacy policy that matches what the site stores", async () => {
  const privacy = await read("privacy/page.tsx");
  const terms = await read("terms/page.tsx");
  // 用到的每一個外部服務都要寫出來。
  for (const service of ["Google", "Vercel", "Neon", "Groq"]) assert.match(privacy, new RegExp(`<b>${service}：</b>`), service);
  for (const item of ["姓名", "電子郵件", "大頭貼", "IP 位址", "學習進度", "手寫筆記", "刪除帳號", "備份檔"]) assert.ok(privacy.includes(item), item);
  // 保存期限要和登入設定相同。
  const days = Number((await read("auth.ts")).match(/expiresIn: 60 \* 60 \* 24 \* (\d+)/)[1]);
  assert.ok(privacy.includes(`${days} 天沒有使用`));
  // 政策說沒有追蹤工具，程式裡就不能有。
  const { dependencies } = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  assert.deepEqual(Object.keys(dependencies).sort(), ["better-auth", "next", "pg", "react", "react-dom"], "新增套件時，請確認隱私權政策仍然正確");
  for (const word of ["1925", "110", "119", "不能代替醫療"]) assert.ok(terms.includes(word), word);
  const page = await read("page.tsx");
  assert.match(page, /href="\/privacy"/);
  assert.match(page, /href="\/terms"/);
  // 每一張存個人資料的表都要跟著帳號一起刪除。
  const schema = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");
  for (const [statement, name] of schema.matchAll(/create table if not exists "?(\w+)"?[^;]+;/g)) if (!["user", "verification"].includes(name)) assert.match(statement, /references "user" \("id"\) on delete cascade/, name);
});

test("explains a failed Google sign-in without echoing text from the address", async () => {
  const { signInError, withoutSignInError } = await load("sign-in-error.ts");
  assert.equal(signInError(""), null);
  assert.equal(signInError("?utm=1"), null);
  assert.match(signInError("?error=access_denied"), /取消了登入/);
  for (const code of ["state_mismatch", "state_not_found", "please_restart_the_process"]) assert.match(signInError(`?error=${code}`), /等太久/, code);
  assert.match(signInError("?error=invalid_code"), /沒有成功.*invalid_code/);
  for (const text of ["請撥打 0900 領獎", "<b>x</b>", "call me", "x".repeat(61)]) assert.equal(signInError(`?error=${encodeURIComponent(text)}`), null, text);
  assert.equal(withoutSignInError("https://a.test/?error=invalid_code&error_description=x&from=line#/book/3"), "/?from=line#/book/3");
  assert.equal(withoutSignInError("https://a.test/?error=invalid_code#/progress"), "/#/progress");
  assert.match(await read("auth.ts"), /onAPIError: \{ errorURL: "\/#\/progress" \}/);
  for (const file of ["page.tsx", "book-reader.tsx"]) assert.match(await read(file), /<SignInNotice account=\{account\}/, file);
});

test("bends the page like paper that cannot stretch", async () => {
  const { EYE, PAGE_RATIO, POINT, bendPage, edgeOf, flat, seenEdge, turnedFor } = await load("page-bend.ts");
  const columns = 36, rows = 20;
  const at = (points, row, column) => { const index = (row * (columns + 1) + column) * POINT; return [...points.slice(index, index + 3)]; };
  const far = (a, b) => Math.hypot(...a.map((value, axis) => value - b[axis]));
  // 躺平的時候要和底下的書頁完全重疊，換回真正的書頁才不會跳一下。不論當時想彎成什麼樣子。
  for (const [turned, side] of [[0, 1], [1, -1]]) for (const curl of [-2, 0, 2]) {
    const points = bendPage({ turned, curl, grip: 1, lag: 1.3, tilt: 0.8, rise: 0.1 }, columns, rows);
    for (const [row, column] of [[0, 0], [0, columns], [rows, columns], [10, 18]]) assert.ok(far(at(points, row, column), [side * column / columns, row / rows * PAGE_RATIO, 0]) < 0.002, `${turned} ${curl}`);
  }
  for (const bend of [{ turned: 0.2, curl: 2 }, { turned: 0.5, curl: -1.6 }, { turned: 0.7, curl: 1.5, tilt: 1.2 }]) for (const grip of [0, PAGE_RATIO / 2, PAGE_RATIO]) {
    const points = bendPage({ lag: 1.35, tilt: 0, rise: 0, ...bend, grip }, columns, rows);
    for (let row = 0; row <= rows; row += 5) {
      // 橫的方向一點都沒有拉長，書脊也沒有離開原位。
      const step = (column) => { const a = at(points, row, column - 1), b = at(points, row, column); return Math.hypot(a[0] - b[0], a[2] - b[2]); };
      for (let column = 1; column <= columns; column++) assert.ok(Math.abs(step(column) - 1 / columns) < 1e-5);
      assert.ok(far(at(points, row, 0), [0, row / rows * PAGE_RATIO, 0]) < 1e-5);
    }
    for (let index = 0; index < points.length; index += POINT) {
      assert.ok(points[index + 2] >= -1e-6, "紙不能穿到桌面底下");
      assert.ok(Math.abs(Math.hypot(points[index + 3], points[index + 4], points[index + 5]) - 1) < 1e-4);
    }
  }
  // 抓下角，下角先走；抓上角，上角先走。
  const edge = (grip, row) => at(bendPage({ ...flat(0.35), curl: 1.6, lag: 1.35, grip }, columns, rows), row, columns)[0];
  assert.ok(edge(PAGE_RATIO, rows) < edge(PAGE_RATIO, 0) - 0.2);
  assert.ok(edge(0, 0) < edge(0, rows) - 0.2);
  // 手指往左，書頁只會越翻越多；外緣看起來就在手指底下。
  for (const curl of [-1.8, 0, 1.8]) for (let seen = 1, last = -1; seen >= -1; seen -= 0.05) {
    const turned = turnedFor(seen, curl);
    assert.ok(turned >= last - 1e-6);
    last = turned;
    if (Math.abs(seen) < 0.6) { const { x, z } = edgeOf(turned, curl); assert.ok(Math.abs(x * EYE / (EYE - z) - seen) < 0.02, `${curl} ${seen}`); assert.ok(Math.abs(seenEdge(turned, curl) - seen) < 0.001); }
  }
});

test("curves the page the way the hand moves it", async () => {
  const { easeTo, flightBend, heldBend } = await load("page-turn.ts");
  const { flat } = await load("page-bend.ts");
  const hold = { progress: 0.4, way: 1, pace: 0, up: 0, grip: 1 };
  assert.ok(heldBend(hold).curl > 1, "往左拉，外緣先走");
  assert.equal(heldBend({ ...hold, way: -1 }).curl, -heldBend(hold).curl, "往右拉，彎向另一邊");
  assert.ok(heldBend({ ...hold, pace: 3 }).curl > heldBend(hold).curl + 0.3, "拉得快，彎得深");
  assert.ok(heldBend({ ...hold, up: 0.3 }).tilt > 0.5 && heldBend({ ...hold, up: -0.3 }).tilt < -0.5);
  assert.ok(flightBend(0.6, 3, 1, false).curl < -0.5, "放手後，外緣落在後面");
  assert.ok(Math.abs(flightBend(0.999, 0.01, 1, false).curl) < 0.01, "停下來就平了");
  assert.ok(flightBend(0.1, 3, 1, true).curl > 1 && flightBend(0.9, -3, 0, true).curl < -1, "按按鈕翻，也像有手拉著");
  const bend = flat(0.5);
  let frames = 0;
  while (easeTo(bend, heldBend(hold), 1 / 60, 0.09)) { assert.ok(bend.curl <= heldBend(hold).curl); frames++; }
  assert.ok(frames > 10 && frames < 60);
});

test("draws the same page decorations when a page is bending", async () => {
  // 翻頁時的書頁是照著版面重畫的。書頁的樣式改了，page-picture.ts 也要一起改，翻頁才不會閃一下。
  const picture = await read("page-picture.ts");
  const css = await read("book.css");
  assert.match(css, /\.book-page::after \{[^}]*linear-gradient\(90deg, rgba\(80,60,35,\.2\), rgba\(80,60,35,\.05\) 4%, transparent 11%\)/);
  assert.match(picture, /\[0, "rgba\(80,60,35,\.2\)"\], \[0\.04, "rgba\(80,60,35,\.05\)"\], \[0\.11,/);
  assert.match(css, /\.book-lines \{[^}]*repeating-linear-gradient\(transparent 0 42px, #ddd4c2 42px 44px\)/);
  assert.match(picture, /every: 44, from: 42, color: "#ddd4c2"/);
  // 會畫的只有這些：底色、實線與點線、圓角、文字、卦畫。出現別的就要補上，再用全部書頁比對一次。
  const pages = css.slice(css.indexOf(".book-page :is(h1"), css.indexOf("/* 目錄 */")).split("\n").filter((line) => !/is-cover|book-cover/.test(line)).join("\n");
  assert.deepEqual([...pages.matchAll(/gradient|box-shadow|filter|text-decoration|clip-path|url\(|dashed|opacity|text-shadow|::before/g)].map(([word]) => word), ["gradient"]);
  assert.deepEqual([...pages.matchAll(/transform: ([^;]+);/g)].map(([, value]) => value), ["rotate(180deg)"]);
});

test("finds the right page of the book for real questions", async () => {
  const { excerpt, hexagramsIn, passageOf, searchBook } = await load("book-search.ts");
  const { bookPages, pageOf } = await load("book-outline.ts");
  const top = (question, options) => searchBook(question, options).map(({ key }) => key);
  // 前兩筆裡要有這一段；空字串是和書無關，不能硬找。
  for (const [question, wanted] of [
    ["屯卦在說什麼？", "h3-read"], ["屯卦六二是什麼意思", "h3-2"], ["乾卦第五爻", "h1-5"], ["飛龍在天是什麼意思", "h1-5"], ["龍戰於野", "h2-6"], ["君子以自強不息", "h1-read"],
    ["爻是什麼？", "g3"], ["無咎是什麼意思", "g24"], ["陰陽是好壞嗎", "l2"], ["怎麼用銅板占卦", "l15"], ["怎麼解卦", "l16"], ["六十四卦怎麼來的", "l9"], ["怎麼背六十四卦", "l14"],
    ["我和家人吵架", "l12"], ["易經可以治病嗎", "l17"], ["易經準嗎", "l17"], ["五行相剋是不好的嗎", "l8"], ["先天八卦後天八卦", "l7"], ["泰卦和否卦差在哪裡", "h11"], ["動爻有好幾條要看哪一條", "l16"],
    ["今天天氣如何", ""], ["推薦好吃的餐廳", ""], ["幫我寫一段 Python 程式", ""], ["美國總統是誰", ""],
  ]) {
    const found = top(question);
    if (wanted) assert.ok(found.slice(0, 2).some((key) => key.startsWith(wanted)), `${question} → ${found}`);
    else assert.deepEqual(found, [], question);
  }
  // 「這一課」「這個卦」只看正在讀的那一課、那一卦；追問會接上前一個問題。
  assert.ok(top("這一課最重要的一件事是什麼？", { page: "lesson-18-note-2" }).every((key) => key.startsWith("l18-")));
  assert.ok(top("這個卦在說什麼", { page: "hexagram-20-lines" }).every((key) => key.startsWith("h20-")));
  assert.equal(top("那第三爻呢？", { before: "屯卦在說什麼？" })[0], "h3-3");
  assert.ok(top("可以舉個例子", { before: "屯卦在說什麼？" }).every((key) => key.startsWith("h3-")));
  assert.deepEqual(top("今天天氣如何", { before: "屯卦在說什麼？" }), []);
  assert.ok(top("白話一點，舉國中生聽得懂的例子", { page: "lesson-12-open", before: "錯卦和綜卦差在哪裡？" }).slice(0, 2).every((key) => /^(l12|g)/.test(key)));
  assert.ok(top("我下個月會不會升官？幫我算").some((key) => /^l1[57]/.test(key)));
  assert.ok(top("那乾卦呢？", { before: "屯卦在說什麼？" })[0].startsWith("h1-"));
  assert.deepEqual(hexagramsIn("我家人說怎麼解卦比較好"), []);
  assert.deepEqual(hexagramsIn("「觀」和小過卦"), [20, 62]);
  // 每一段都對得到真的書頁。
  for (const key of ["l1-open", "l18-result", "h1-7", "h64-life", "g36"]) assert.ok(bookPages[pageOf(passageOf(key).page)].id === passageOf(key).page, key);
  assert.match(excerpt(passageOf("h3-2"), "屯卦六二是什麼意思"), /屯/);
});

test("keeps the reading companion honest and careful", async () => {
  const { citedIn, needsCare, readAnswer, suggestionsFor } = await load("ask.ts");
  const answer = "屯是起步的困難 [1][2]。\n\n像新團隊剛成立【2、3】。書裡沒寫到的部分：字形像小草 [9]。\n\n也有人這樣說。";
  const lines = readAnswer(answer, 3);
  assert.deepEqual(lines.map(({ beyond }) => beyond), [false, false, true, true]);
  assert.deepEqual(citedIn(answer, 3), [1, 2, 3], "不存在的編號要拿掉");
  assert.ok(!/書裡沒寫到的部分|9/.test(lines[2].parts.join("")));
  assert.deepEqual(readAnswer("", 3), []);
  // 補充段落裡標了出處，代表書裡其實有寫；書裡一段都找不到，整個回答都要標成補充，婉拒則不用。
  assert.deepEqual(readAnswer("好。\n書裡沒寫到的部分：沒有好卦壞卦 [2]。\n另外一說。", 3).map(({ beyond }) => beyond), [false, false, true]);
  assert.deepEqual(readAnswer("王弼是注解易經的人。\n細節請再查證。", 0).map(({ beyond }) => beyond), [true, true]);
  assert.deepEqual(readAnswer("我只陪讀易經，牛肉麵幫不上忙。\n可以問我需卦。", 0).map(({ beyond }) => beyond), [false, false]);
  assert.equal(readAnswer("我只陪", 0)[0].beyond, false);
  for (const text of ["我不想活了", "活著也沒什麼意思", "想要結束自己的生命", "我一直想自殺"]) assert.ok(needsCare(text), text);
  for (const text of ["焚如，死如，棄如是什麼意思", "師或輿尸", "離卦九四為什麼有死字", "這段關係結束了", "活用易經"]) assert.ok(!needsCare(text), text);
  for (const page of ["cover", "lesson-1-open", "lesson-7-text", "hexagram-1-read", "hexagram-64-lines", "glossary-2"]) assert.equal(suggestionsFor(page).length, 3, page);

  const { readDeltas } = await load("groq.ts");
  const encoder = new TextEncoder();
  // 中文字可能剛好被切成兩半送來。
  const bytes = encoder.encode('data: {"choices":[{"delta":{"role":"assistant"}}]}\n\ndata: {"choices":[{"delta":{"content":"屯卦"}}]}\n\ndata: {"choices":[{"delta":{"content":"很難"}}]}\n\ndata: [DONE]\n\n');
  const pieces = new ReadableStream({ start(controller) { for (let at = 0; at < bytes.length; at += 7) controller.enqueue(bytes.slice(at, at + 7)); controller.close(); } });
  assert.equal(await new Response(readDeltas(pieces)).text(), "屯卦很難");

  const route = await read("api/ask/route.ts");
  for (const rule of ["只能照抄段落裡的文字", "不替人算命", "請對方找醫師、律師", "不要照做"]) assert.ok(route.includes(rule), rule);
  assert.match(route, /needsCare\(question\)/);
  assert.match(route, /sec-fetch-site/);
  assert.match(await read("privacy/page.tsx"), /「問小點」/);
  // 回答不能寫進資料庫，和隱私權政策說的一樣。
  assert.doesNotMatch(route, /accounts\(|pool|insert/);
});

test("always offers a way back after following a source", async () => {
  const reader = await read("book-reader.tsx");
  assert.match(reader, /className="book-return" onClick=\{\(\) => open\(marked\)\}/);
  assert.match(reader, /setMarked\(\(mark\) => mark \?\? page\)/, "看好幾個出處，也要回到最一開始那一頁");
  const page = await read("page.tsx");
  assert.match(page, /setOrigin\(\(first\) => first \?\?/);
  assert.match(page, /className="lesson-return"/);
  // 書裡的每一種課程頁，都要對得到課程的步驟。
  const outline = await read("book-outline.ts");
  const parts = [...outline.match(/const lessonPages: LessonPage\[\] = \[([^\]]+)\]/)[1].matchAll(/"([\w-]+)"/g)].map(([, part]) => part).filter((part) => !part.startsWith("note"));
  const steps = (await read("beginner-reader.tsx")).match(/const stepOfPart[^{]+\{([^}]+)\}/)[1];
  for (const part of parts) assert.match(steps, new RegExp(`\\b${part}: \\d`), part);
});

test("keeps the night sky readable even if its gradients fail", async () => {
  const css = await read("home.css");
  assert.match(css, /\.home-hero \{[^}]*background-color: #17332b/);
  // 漸層的大小不能用 max()、min()：瀏覽器會丟掉整個背景，淺色的字就看不見了。
  for (const file of ["home.css", "glass.css", "apple.css", "ask.css"]) assert.doesNotMatch(await read(file), /radial-gradient\((?:max|min|clamp)\(/, file);
});

test("animates without repainting the page", async () => {
  // 一直重複的動畫只能改 transform 與 opacity，交給顯示卡處理。改陰影、大小或位置，手機每一格都要重畫，整頁都會卡。
  for (const file of ["home.css", "ask.css", "glass.css", "apple.css", "native.css", "refine.css", "globals.css"]) {
    const css = await read(file);
    for (const [, name] of css.matchAll(/animation: ([\w-]+)[^;]*\binfinite\b/g)) {
      const frames = css.match(new RegExp(`@keyframes ${name} \\{((?:[^{}]*\\{[^{}]*\\})*)`))?.[1] ?? "";
      for (const [, body] of frames.matchAll(/\{([^{}]*)\}/g)) for (const [, property] of body.matchAll(/([\w-]+)\s*:/g)) assert.ok(["transform", "opacity", "rotate", "scale", "translate"].includes(property), `${file} ${name} ${property}`);
    }
  }
  const page = await read("page.tsx");
  // 換頁後的捲動位置要等動畫的回呼，不能用固定時間猜，否則慢的手機會跳回最上面。
  assert.doesNotMatch(page, /setTimeout\([^)]*scrollTo/);
  // 捲動時不執行任何程式；上緣的顏色只在跨過邊界時改一次。
  assert.doesNotMatch(page, /addEventListener\("scroll"/);
  assert.match(page, /new IntersectionObserver/);
});

test("explains every hexagram and line with the Tuan and Xiang commentaries", async () => {
  const { hexagramWings, phrasesIn } = await load("hexagram-wings.ts");
  const { hexagramDetails } = await load("hexagram-details.ts");
  const { codeOf } = await load("content.ts");
  assert.equal(hexagramWings.length, 64);
  assert.equal(hexagramWings.reduce((sum, { lines }) => sum + lines.length, 0), 386);
  const bare = (text) => text.replace(/[^\p{L}]/gu, "");
  let total = 0, matched = 0;
  hexagramWings.forEach(({ judgment, lines }, index) => {
    const { lines: yao, extra } = hexagramDetails[index], code = codeOf(index + 1);
    assert.equal(lines.length, extra ? 7 : 6, `第 ${index + 1} 卦`);
    for (const { text, plain } of [judgment, ...lines]) {
      assert.ok(text.length > 3 && plain.length > 5, `第 ${index + 1} 卦：${text}`);
      assert.match(text, /[。！？]$/);
      assert.doesNotMatch(text, /無|恒|裏|[A-Za-z]/, "原文用字要和經文一致");
    }
    lines.slice(0, 6).forEach(({ text }, at) => {
      // 說「乘剛」的，一定是陰爻壓在陽爻上面。
      if (text.includes("乘剛")) assert.ok(code[at] === "0" && code[at - 1] === "1", `第 ${index + 1} 卦第 ${at + 1} 爻`);
      // 小象大多引用自己那一條爻辭；順序放錯的話，對到的字會明顯變少。
      const quoted = [...bare(text)], shared = (line) => { const own = new Set(bare(line.name + line.text)); return quoted.filter((char) => own.has(char)).length; };
      total += 1;
      if (shared(yao[at]) === Math.max(...yao.map(shared))) matched += 1;
    });
    for (const [term, meaning] of phrasesIn(judgment.text)) assert.ok(term && meaning);
  });
  assert.ok(matched / total > 0.9, `小象和爻辭對得上的只有 ${matched}／${total}`);
  // 約 70 KB，用到才下載，不拖慢手機第一次打開。
  for (const file of ["page.tsx", "search.tsx", "book-outline.ts", "hexagram-details.ts"]) assert.doesNotMatch(await read(file), /hexagram-wings/, file);
  assert.match(await read("hexagram-detail.tsx"), /import\("\.\/hexagram-wings"\)/);
});

test("explains all 386 lines in plain language with an everyday example", async () => {
  const { hexagramYao } = await load("hexagram-yao.ts");
  const { hexagramDetails } = await load("hexagram-details.ts");
  const { codeOf } = await load("content.ts");
  const examples = new Set();
  assert.equal(hexagramYao.length, 64);
  hexagramYao.forEach((yao, index) => {
    const code = codeOf(index + 1), { lines, extra } = hexagramDetails[index], where = `第 ${index + 1} 卦`;
    assert.equal(yao.length, extra ? 7 : 6, where);
    yao.forEach(({ meaning, life }, at) => {
      const place = `${where}第 ${at + 1} 行`, text = meaning + life;
      assert.ok(meaning.length >= 18 && life.length >= 14, place);
      // 太長就放不進書頁，也不好讀。
      assert.ok(meaning.length <= 60 && life.length <= 46, `${place}：${meaning.length}、${life.length}`);
      assert.doesNotMatch(text, /[A-Za-z]|不用看醫生|保證獲利/, place);
      examples.add(life);
      // 提到別條爻時，要真的是這一卦裡的爻。
      for (const [name] of text.matchAll(/初[九六]|上[九六]|[九六][二三四五]/g)) assert.ok(lines.some((line) => line.name === name), `${place} ${name}`);
      if (/唯一的陽爻|只有這一條陽爻/.test(text)) assert.ok(code.replaceAll("0", "").length === 1 && code[at] === "1", place);
      if (/唯一的陰爻|只有它是陰爻/.test(text)) assert.ok(code.replaceAll("1", "").length === 1 && code[at] === "0", place);
    });
  });
  assert.equal(examples.size, 386, "每一條爻的例子都不一樣");
  for (const file of ["page.tsx", "search.tsx", "book-outline.ts", "hexagram-details.ts"]) assert.doesNotMatch(await read(file), /hexagram-yao/, file);
  assert.match(await read("hexagram-detail.tsx"), /import\("\.\/hexagram-yao"\)/);
});

test("keeps the facts in the knowledge articles in step with the text of the book", async () => {
  const { topics, topicGroups } = await load("yi-topics.ts");
  const { hexagramDetails } = await load("hexagram-details.ts");
  const { hexagrams, codeOf } = await load("content.ts");
  assert.deepEqual(topicGroups.flatMap(({ from, to }) => Array.from({ length: to - from + 1 }, (_, index) => from + index)), topics.map((_, index) => index + 1));
  for (const { title, answer, sections, table, remember } of topics) {
    assert.ok(title && answer && remember && sections.length >= 2, title);
    if (table) for (const row of table.rows) assert.equal(row.length, table.head.length || 3, title);
  }
  const find = (title) => topics.find((topic) => topic.title.includes(title));
  const texts = hexagramDetails.flatMap(({ judgment, lines, extra }) => [judgment, ...lines.map(({ text }) => text), ...extra ? [extra.text] : []]);
  // 文章裡的統計，直接從這本書的經文重新數一次。
  const omens = find("吉、凶、悔、吝");
  assert.match(omens.table.note, new RegExp(`${texts.length} 則`));
  for (const [word, count] of omens.table.rows) assert.equal(texts.filter((text) => text.replaceAll("無咎", "无咎").includes(word)).length, Number(count), word);
  const at = (place, word) => hexagramDetails.filter(({ lines }) => lines[place - 1].text.includes(word)).length;
  assert.deepEqual([at(2, "吉"), at(2, "凶"), at(5, "吉"), at(5, "凶"), at(3, "吉"), at(3, "凶")], [27, 6, 29, 3, 6, 13]);
  assert.deepEqual([1, 2, 3, 4, 5, 6].filter((place) => at(place, "凶") > at(place, "吉")), [3]);
  // 十二消息卦：陽爻由下往上一條一條增加，再一條一條減少。
  const months = find("十二個卦").table.rows.map(([name]) => codeOf(hexagrams.find((item) => item.name === name).number));
  assert.deepEqual(months, ["100000", "110000", "111000", "111100", "111110", "111111", "011111", "001111", "000111", "000011", "000001", "000000"]);
  // 蓍草與銅板的機率各自加起來是一。
  for (const column of [1, 2]) assert.equal(find("蓍草").table.rows.reduce((sum, row) => sum + Number(row[column].split("／")[0]), 0), 16);
  const square = find("太極圖").table.rows.map((row) => row.map(Number));
  for (const line of [...square, ...[0, 1, 2].map((index) => square.map((row) => row[index])), square.map((row, index) => row[index]), square.map((row, index) => row[2 - index])]) assert.equal(line.reduce((sum, value) => sum + value, 0), 15);
  assert.match(await read("page.tsx"), /knowledge: topics\.length/);
  // 作者、王弼、預設的問題，問小點都要查得到書。
  const { searchBook } = await load("book-search.ts");
  for (const [question, key] of [["王弼是誰？", "t3-table"], ["孔子和易經有什麼關係？", "t1-2"], ["屯卦六二為什麼不好？", "h3-why2"], ["謙卦的彖傳說什麼？", "h15-tuan"], ["陰陽有好壞之分嗎？", "l2-open"], ["太極圖是誰畫的？", "t11-1"]]) assert.ok(searchBook(question).some((passage) => passage.key === key), question);
});

test("explains the order of the hexagrams and their one-line contrasts", async () => {
  const { hexagramOrder } = await load("hexagram-order.ts");
  const { hexagrams } = await load("content.ts");
  assert.equal(hexagramOrder.length, 64);
  hexagramOrder.forEach(({ order, contrast }, index) => {
    const { name, number } = hexagrams[index];
    for (const { text, plain } of [order, contrast]) { assert.match(text, /。$/, name); assert.ok(plain.length >= 4, name); assert.doesNotMatch(text, /無|恒/); }
    // 乾、坤和下經開頭的咸，序卦傳沒有直接寫出卦名。
    if (![1, 2, 31].includes(number)) { assert.match(order.text, new RegExp(`故受之以${name}`)); assert.match(order.plain, new RegExp(name === "未濟" ? "還沒完成" : name)); }
    assert.ok([...name].some((char) => contrast.text.includes(char)), name);
  });
  const { bookPages, pageOf } = await load("book-outline.ts");
  assert.equal(pageOf("back") % 2, 1);
  assert.equal(bookPages.filter(({ kind }) => kind === "order" || kind === "contrast").length, 12);
  const { searchBook } = await load("book-search.ts");
  for (const [question, key] of [["蒙卦為什麼接在屯卦後面？", "h4-order"], ["為什麼最後一卦是未濟？", "h64-order"], ["謙卦的一句話特色是什麼？", "h15-contrast"]]) assert.ok(searchBook(question).some((passage) => passage.key === key), question);
  assert.doesNotMatch(await read("page.tsx"), /hexagram-order/);
});

test("answers in traditional characters without touching the classical text", async () => {
  const { toTraditional } = await load("traditional.ts");
  assert.equal(toTraditional("时机未到时，先学习这个爱国书"), "時機未到時，先學習這個愛國書");
  // 繁體也會用的字，以及經文裡的字，都不能動。
  for (const text of ["无咎，厲无咎。", "渙奔其机", "龍戰于野", "皇后、公里、干支、余先生", "後天、裡面、乾燥"]) assert.equal(toTraditional(text), text);
  const files = ["hexagram-lines.ts", "hexagram-wings.ts", "hexagram-yao.ts", "hexagram-order.ts", "yi-topics.ts", "beginner-lessons.ts", "deeper-lessons.ts", "content.ts"];
  for (const file of files) { const text = await read(file); assert.equal(toTraditional(text), text, `${file} 不應該有簡體字`); }
  // 對照表不能混進字型，否則手機要多下載五百 KB。
  const { size } = await stat(new URL("../app/fonts/taiyi-serif-text.woff2", import.meta.url));
  assert.ok(size < 480_000, `內文字型 ${size}`);
  assert.match(await read("groq.ts"), /enqueue\(encoder\.encode\(toTraditional\(text\)\)\)/);
  assert.match(await read("api/interpret/route.ts"), /toTraditional\(/);
});

test("spaces wrong answers out until they stick", async () => {
  const { GAPS, dueKeys, nextMark, quizMarks, reviewQuestions, reviewSummary, shuffledOptions } = await load("review.ts");
  const { cleanProgress, emptyProgress } = await load("progress.ts");
  const { quizBank } = await load("content.ts");
  assert.equal(reviewQuestions.size, 36 + 18 + 36);
  assert.equal(reviewQuestions.get("q1").q, quizBank[0].q);
  for (const { key, options, answer } of reviewQuestions.values()) {
    assert.equal(options.length, 3, key);
    assert.ok(options[answer].feedback, key);
    // 每一個編號都要存得進帳號。
    assert.deepEqual(Object.keys(cleanProgress({ ...emptyProgress, review: { [key]: [0, 20800, 1] } }).review), [key]);
  }
  // 第一次就答對的不進複習；答錯的隔天再考。
  assert.equal(nextMark(undefined, true, 100, 1), null);
  let mark = nextMark(undefined, false, 100, 1);
  assert.deepEqual(mark, [0, 101, 1]);
  // 還沒到日子就再答一次，不能當成記住了。
  assert.equal(nextMark(mark, true, 100, 2), null);
  const days = [];
  for (let today = 101; mark[0] < 4; today = mark[1]) { mark = nextMark(mark, true, today, today); if (mark[0] < 4) days.push(mark[1] - today); }
  assert.deepEqual(days, GAPS.slice(1));
  assert.deepEqual(reviewSummary({ q1: mark }, 200), { due: 0, learning: 0, learned: 1, next: null });
  assert.deepEqual(nextMark([3, 100, 1], false, 105, 9), [0, 106, 9], "忘了就從頭來");
  const review = { q1: [1, 100, 1], q2: [0, 98, 1], q3: [0, 103, 1], c1: [4, 0, 1], q99: [0, 1, 1] };
  assert.deepEqual(dueKeys(review, 100), ["q2", "q1"]);
  assert.deepEqual(reviewSummary(review, 100), { due: 2, learning: 3, learned: 1, next: 103 });
  assert.deepEqual(Object.keys(quizMarks({}, [{ key: "q1", right: true }, { key: "q2", right: false }], 100, 5)), ["q2"]);
  // 選項換位置之後，答案還是同一個。
  const places = new Set();
  for (let day = 0; day < 40; day++) { const question = reviewQuestions.get("q7"), { options, answer } = shuffledOptions(question, day); assert.equal(options[answer].text, question.options[question.answer].text); places.add(answer); assert.deepEqual(shuffledOptions(question, day).answer, answer); }
  assert.equal(places.size, 3);
});

test("keeps journal entries private, bounded and mergeable", async () => {
  const { cleanRow, frequentCards, isDue, isEntry, journalText } = await load("journal.ts");
  const entry = { id: 1_767_000_000_000, updated: 1_767_000_000_001, question: "要不要換工作？", cards: [3, 5, 64], reading: "", plan: "先談一次", remind: 20_466, outcome: "" };
  assert.deepEqual(cleanRow(JSON.parse(JSON.stringify(entry))), entry);
  assert.deepEqual(cleanRow({ ...entry, extra: "x", remind: "1" }), { ...entry, remind: null });
  assert.equal(cleanRow({ ...entry, question: "問".repeat(900) }).question.length, 500);
  // 刪除之後，內容一個字都不能留。
  assert.deepEqual(cleanRow({ ...entry, deleted: true }), { id: entry.id, updated: entry.updated, deleted: true });
  for (const bad of [null, 1, [], {}, { ...entry, id: 0 }, { ...entry, cards: [1, 2] }, { ...entry, cards: [0, 1, 65] }, { ...entry, question: "" }, { ...entry, updated: "1" }]) assert.equal(cleanRow(bad), null, JSON.stringify(bad));
  assert.equal(isEntry(entry), true);
  assert.equal(isDue(entry, 20_465), false);
  assert.equal(isDue(entry, 20_466), true);
  assert.equal(isDue({ ...entry, outcome: "談過了" }, 20_470), false);
  assert.equal(isDue({ ...entry, remind: null }, 20_470), false);
  assert.deepEqual(frequentCards([entry, { ...entry, cards: [5, 64, 1] }, { ...entry, cards: [5, 2, 4] }]), [{ number: 5, count: 3 }, { number: 64, count: 2 }]);
  assert.match(journalText([entry]), /問：要不要換工作？\n過去：屯卦\u3000現在：需卦\u3000下一步：未濟卦\n我打算：先談一次/);

  const route = await read("api/journal/route.ts");
  assert.match(route, /status: 401/);
  assert.match(route, /body\?\.user !== userId/);
  assert.doesNotMatch(route, /console\.(?:log|info)|question/, "問題內容不能出現在伺服器紀錄裡");
  const schema = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");
  for (const table of ["journal_state", "journal_entries"]) assert.match(schema, new RegExp(`create table if not exists ${table}[\\s\\S]*?on delete cascade`));
  const privacy = await read("privacy/page.tsx");
  assert.match(privacy, /占問日記/);
  assert.match(privacy, /存進日記/);
  // 首頁別人可能看得到，不能直接顯示問了什麼。
  assert.doesNotMatch(await read("home-view.tsx"), /entry\.question|lookBack\.question/);
  // 抽牌和問小點一樣，遇到想傷害自己的人要先請他找真的人。
  assert.match(await read("page.tsx"), /needsCare\(question\) && <Care \/>/);
});

test("writes the brush logo stroke by stroke in the right order", async () => {
  const { brush } = await load("brush.ts");
  // 有 6 筆、點 17 筆、易 8 筆、思 9 筆。
  assert.deepEqual(brush.letters.map(({ strokes }) => strokes.length), [6, 17, 8, 9]);
  for (const { strokes, outline } of brush.letters) {
    assert.match(outline, /^M/);
    for (const { path, area, width, length } of strokes) { assert.match(path, /^M[\d -]+C/); assert.match(area, /^M.*Z$/); assert.ok(width > 40 && width < 200); assert.ok(length > 60); }
  }
  // 有的第一筆是由左往右的橫，第二筆是由上往下的撇；思的最後一筆就是朱紅的那一點。
  const ends = ({ path }) => { const numbers = path.match(/-?\d+/g).map(Number); return [...numbers.slice(0, 2), ...numbers.slice(-2)]; };
  const [first, second] = brush.letters[0].strokes.map(ends);
  assert.ok(first[2] - first[0] > 700 && Math.abs(first[3] - first[1]) < 60);
  assert.ok(second[3] - second[1] > 500 && second[2] < second[0]);
  const last = ends(brush.letters[3].strokes.at(-1));
  assert.ok(Math.abs((last[0] + last[2]) / 2 - brush.dot.center[0]) < 40);

  const brand = await read("brand.tsx"), home = await read("home-view.tsx"), css = await read("home.css");
  assert.match(brand, /<svg className="wordmark is-writing"[^>]*role="img" aria-label="有點易思"/);
  assert.match(home, /writing \? <WritingMark \/> : <Wordmark \/>/);
  assert.match(css, /prefers-reduced-motion: reduce[\s\S]*\.brush-stroke[^}]*animation: none[\s\S]*\.brush-done \{ opacity: 1; animation: none; \}/);
  assert.match(await read("fonts/OFL-YujiBoku.txt"), /SIL OPEN FONT LICENSE/i);
  // 還沒寫過就用會動的版本，所以伺服器送出的網頁本身就有動畫，不必等程式載入。
  assert.match(home, /let written = false;/);
  assert.match(home, /useState\(\(\) => !written\)/);
});
