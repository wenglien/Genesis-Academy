import { beginnerLessons } from "./beginner-lessons";
import { CONTRAST_PER_PAGE, ORDER_PER_PAGE, TERMS_PER_PAGE } from "./book-outline";
import { codeOf, glossary, hexagrams } from "./content";
import { deeperLessons } from "./deeper-lessons";
import { hexagramDetails } from "./hexagram-details";
import { hexagramWings } from "./hexagram-wings";
import { hexagramYao } from "./hexagram-yao";
import { hexagramOrder } from "./hexagram-order";
import { frontOf, topics } from "./yi-topics";

/** 在書裡找相關段落。畫面和伺服器用同一套，所以斷網或 AI 休息時，也查得到書。 */
export type Passage = {
  key: string;
  /** 在書本的哪一頁，見 book-outline.ts。 */
  page: string;
  title: string;
  part: string;
  text: string;
};

const place = { 0: "初", 1: "二", 2: "三", 3: "四", 4: "五", 5: "上" } as const;

const passages: Passage[] = [
  ...beginnerLessons.flatMap((lesson, index): Passage[] => {
    const id = index + 1, deeper = deeperLessons[index];
    const half = Math.floor(deeper.walk.steps.length / 2);
    const steps = (from: number, to: number) => deeper.walk.steps.slice(from, to).map((step) => `${step.title}：${step.body}`).join("");
    const make = (page: string, part: string, text: string): Passage => ({ key: `l${id}-${page}`, page: `lesson-${id}-${page}`, title: `第 ${id} 課 · ${lesson.title}`, part, text });
    return [
      make("open", "一句話回答", `${lesson.title}${lesson.answer}${lesson.words.map(([term, meaning]) => `${term}：${meaning}`).join("")}`),
      make("points", "重點", lesson.points.slice(0, 2).map((point) => `${point.title}。${point.body}`).join("")),
      make("example", "放進生活裡看", `${lesson.points[2].title}。${lesson.points[2].body}${lesson.example.body}`),
      make("why", deeper.why.title, deeper.why.body.join("")),
      make("text", "讀一句原文", `${deeper.text.source}：「${deeper.text.quote}」白話：${deeper.text.plain}${deeper.text.insight}`),
      make("walk", deeper.walk.title, `${deeper.walk.setting}${steps(0, half)}`),
      make("result", deeper.walk.title, `${steps(half, deeper.walk.steps.length)}${deeper.walk.result}`),
      make("myths", "常見誤會", deeper.myths.map(({ wrong, right }) => `誤會：${wrong}其實：${right}`).join("")),
    ];
  }),
  ...hexagrams.flatMap(({ number, name, upper, lower, theme, summary }, index): Passage[] => {
    const detail = hexagramDetails[index];
    const title = `第 ${number} 卦 · ${name}`;
    return [
      { key: `h${number}-read`, page: `hexagram-${number}-read`, title, part: "卦辭與大象", text: `${name}卦，${upper}上${lower}下，${theme}。${summary}卦辭：「${detail.judgment}」白話：${detail.judgmentPlain}大象：「${detail.image}」白話：${detail.imagePlain}` },
      { key: `h${number}-life`, page: `hexagram-${number}-read`, title, part: "放進生活裡", text: `${name}卦真正難的地方：${detail.tension}${detail.everydayScene}` },
      ...[...detail.lines, ...detail.extra ? [detail.extra] : []].map((line, at): Passage => ({ key: `h${number}-${at + 1}`, page: `hexagram-${number}-yao${at < 3 ? 1 : 2}`, title, part: line.name, text: `${name}卦${line.name}：「${line.text}」白話：${line.plain}${hexagramYao[index][at].meaning}放進生活：${hexagramYao[index][at].life}` })),
      { key: `h${number}-order`, page: `order-${Math.floor(index / ORDER_PER_PAGE) + 1}`, title, part: number > 1 ? `序卦傳：六十四卦的順序，${name}卦為什麼接在${hexagrams[index - 1].name}卦後面` : "序卦傳：六十四卦為什麼從乾卦開始", text: `序卦傳：「${hexagramOrder[index].order.text}」白話：${hexagramOrder[index].order.plain}` },
      { key: `h${number}-contrast`, page: `contrast-${Math.floor(index / CONTRAST_PER_PAGE) + 1}`, title, part: `雜卦傳：${name}卦一句話的特色`, text: `雜卦傳：「${hexagramOrder[index].contrast.text}」白話：${hexagramOrder[index].contrast.plain}` },
      { key: `h${number}-tuan`, page: `hexagram-${number}-tuan`, title, part: "彖傳", text: `${name}卦彖傳：「${hexagramWings[index].judgment.text}」白話：${hexagramWings[index].judgment.plain}` },
      ...hexagramWings[index].lines.map((line, at): Passage => {
        const label = (detail.lines[at] ?? detail.extra!).name;
        return { key: `h${number}-why${at + 1}`, page: `hexagram-${number}-image`, title, part: `${label} · 小象傳`, text: `${name}卦${label}的小象傳：「${line.text}」白話：${line.plain}` };
      }),
    ];
  }),
  ...topics.flatMap((topic, index): Passage[] => {
    const { title, answer, quote, sections, table, remember } = topic;
    const id = index + 1, name = `易學知識 · ${title}`;
    const rows = table?.rows.map((row) => row.join("，")).join("；");
    return [
      { key: `t${id}-1`, page: `topic-${id}-read`, title: name, part: "一句話回答", text: `${title}${answer}${quote ? `${quote.source}：「${quote.text}」${quote.plain}` : ""}${remember}` },
      ...sections.map((section, at): Passage => ({ key: `t${id}-${at + 2}`, page: `topic-${id}-${at >= frontOf(topic) ? "more" : "read"}`, title: name, part: section.title, text: `${section.title}。${section.body}` })),
      ...rows ? [{ key: `t${id}-table`, page: `topic-${id}-more`, title: name, part: "對照表", text: `${title}${table!.title ?? ""}${rows}。${table!.note ?? ""}` }] : [],
    ];
  }),
  ...glossary.map(([term, meaning], index): Passage => ({ key: `g${index + 1}`, page: `glossary-${Math.floor(index / TERMS_PER_PAGE) + 1}`, title: "附錄 · 術語", part: term, text: `${term}：${meaning}` })),
];
const byKey = new Map(passages.map((passage) => [passage.key, passage]));
export const passageOf = (key: string) => byKey.get(key);

/** 異體字與數字寫法當成一樣，標點換成空格。 */
const plain = (text: string) => text.replaceAll("无", "無").replaceAll("于", "於").replaceAll("六十四", " 64 ").replaceAll("十八課", " 18 課").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ");
/** 問句裡常見、但和內容無關的字。留著會找到一堆不相干的段落。 */
const filler = /什麼意思|是什麼|為什麼|什麼|怎麼樣|怎麼|如何|請問|請你|請|告訴我|幫我|解釋一下|解釋|說明|可以|應該|需要|意思|一下|這個|那個|這一|是不是|有沒有|能不能|會不會|代表|想知道|想問|覺得|現在|下個月|下週|下星期|明天|今年|明年|最近|我們|他們|你們|我|你|他|她|它|的|了|嗎|呢|啊|吧|是|在|有|和|跟|與|會|要|想|用|就|都|也|很|該/g;

/** 書裡用的是另一種說法時，也一起找。 */
const alike: [RegExp, string][] = [
  [/治病|看病|生病|吃藥|身體不舒服|癌/, "生病 醫生 停藥"], [/股票|投資|賺錢|發財|理財/, "投資 獲利"], [/官司|告他|打官司|法院/, "官司 律師"],
  [/硬幣|錢幣|銅錢|搖卦|卜卦|起卦/, "銅板 占卦"], [/凶|倒楣|壞卦|不好的卦/, "凶 壞卦 吉凶"], [/準不準|準嗎|迷信|科學/, "很準 占卦"],
  [/背不起來|記不住|怎麼背|怎麼記/, "全部背 常見的處境"], [/算命|運勢|幫我算|升官|升遷|會不會成功|能不能成功|會不會考上|中獎/, "好問題 能做的事 會不會成功 我要注意什麼"],
  [/分手|離婚|曖昧|喜歡的人/, "感情 對方"],
  [/好壞|哪個好|比較好嗎|好還是壞/, "沒有哪一個比較好 好的 壞的 好卦 壞卦"], [/孔子|文王|周公|伏羲|作者|誰寫/, "聖人 卦辭 易傳 誰寫的"], [/太極|八卦圖/, "太極圖 流傳"],
];

/** 兩個字一組。中文不必斷詞，這樣就夠準。 */
function pairs(text: string) {
  const found: string[] = [];
  for (const run of text.split(" ")) {
    if (/^[a-z0-9]+$/.test(run)) { found.push(run); continue; }
    const chars = [...run];
    if (chars.length === 1) found.push(run);
    for (let at = 0; at + 1 < chars.length; at++) found.push(chars[at] + chars[at + 1]);
  }
  return found;
}

type Index = { counts: Map<string, number>[]; lengths: number[]; average: number; rarity: (word: string) => number; rarest: number };
let index: Index | null = null;
/** 第一次查才建立，不拖慢開書。 */
function ready(): Index {
  if (index) return index;
  const seen = new Map<string, number>();
  const counts = passages.map((passage) => {
    const count = new Map<string, number>();
    for (const word of pairs(plain(`${passage.title} ${passage.part} ${passage.text}`))) count.set(word, (count.get(word) ?? 0) + 1);
    for (const word of count.keys()) seen.set(word, (seen.get(word) ?? 0) + 1);
    return count;
  });
  const lengths = counts.map((count) => [...count.values()].reduce((sum, value) => sum + value, 0));
  return index = { counts, lengths, average: lengths.reduce((sum, value) => sum + value, 0) / lengths.length, rarity: (word) => { const times = seen.get(word) ?? 0; return times ? Math.log(1 + (passages.length - times + 0.5) / (times + 0.5)) : 0; }, rarest: Math.log(1 + passages.length) };
}

/** 問題裡提到哪些卦。單字的卦名很容易和平常說話混在一起，要寫成「屯卦」或加引號才算。 */
export function hexagramsIn(text: string): number[] {
  const asked = text.replaceAll("無妄", "无妄").replaceAll("恒", "恆");
  return hexagrams.filter(({ name }) => {
    if (asked.trim() === name || asked.includes(`「${name}」`)) return true;
    // 「解卦」多半是在說怎麼解讀。
    if (name === "解") return /(?:^|[，。和跟與看是])解卦(?!的?(?:步驟|方法|順序|流程|時))/.test(asked);
    if (asked.includes(`${name}卦`)) return true;
    return name.length > 1 && name !== "家人" && asked.includes(name);
  }).map(({ number }) => number);
}

/** 問題裡提到第幾條線：「九五」「初六」或「第二爻」「第五條線」。 */
function linesIn(text: string, number: number): number[] {
  const code = codeOf(number);
  return [0, 1, 2, 3, 4, 5].filter((at) => {
    const kind = code[at] === "1" ? "九" : "六", spot = place[at as keyof typeof place];
    return text.includes(at === 0 || at === 5 ? spot + kind : kind + spot) || new RegExp(`第?${["[一初1]", "[二2]", "[三3]", "[四4]", "[五5]", "[六上6]"][at]}(?:條線|條爻|爻)`).test(text);
  });
}

const group = (page: string) => page.replace(/-[a-z]+(?:-\d+)?$/, "");

type Options = { page?: string; before?: string; limit?: number };
/** page 是讀者正翻開的那一頁，before 是上一個問題，追問時用來接上文。 */
export function searchBook(question: string, { page = "", before = "", limit = 5 }: Options = {}): Passage[] {
  const { counts, lengths, average, rarity, rarest } = ready();
  const weights = new Map<string, number>();
  const add = (words: string[], weight: number) => { for (const word of words) weights.set(word, Math.max(weights.get(word) ?? 0, weight * rarity(word))); };
  const meant = (text: string) => pairs(plain(text).replace(filler, " "));
  const asked = new Set(meant(question));
  // 「那第三爻呢」「舉個例子」「白話一點」才是接著上一題問；忽然換話題就不要牽拖前一題。
  const follows = Boolean(before) && question.length < 24 && !hexagramsIn(question).length && (/^(?:那|再|還有|所以|為什麼|它|這|然後|舉|例如|更|多說|白話|簡單)/.test(question) || /(?:呢|一點|一些|白話|清楚|簡單|詳細|例子)[？?。！]?$/.test(question));
  add([...asked], follows ? 0.4 : 1);
  // 引用原文時，「在」「有」這些字也要算，例如「飛龍在天」。
  if (!follows) add(pairs(plain(question)), 0.6);
  for (const [words, instead] of alike) if (words.test(question)) { add(meant(instead), 0.7); for (const word of meant(instead)) asked.add(word); }
  // 接著問的時候，要找的多半還是上一題的內容。
  if (follows) add(meant(before), 1);
  const here = /這一?頁|這一?課|這個?卦|這裡|這句|這條|這一?段|目前/.test(question);
  let named = hexagramsIn(question);
  if (!named.length && follows) named = hexagramsIn(before);
  if (!named.length && here && page.startsWith("hexagram-")) named = [Number(page.split("-")[1])];
  const lines = new Map(named.map((number) => [number, linesIn(question, number)]));

  const scored = passages.map((passage, at) => {
    let score = 0, matched = 0, total = 0;
    for (const word of asked) { const weight = rarity(word) || rarest; total += weight; if (counts[at].has(word)) matched += weight; }
    for (const [word, weight] of weights) {
      const times = counts[at].get(word);
      if (times) score += weight * times * 2.2 / (times + 1.2 * (0.4 + 0.6 * lengths[at] / average));
    }
    const words = score;
    // 只剛好碰到一兩個常見字，不算相關。
    if (total && matched / total < 0.28 && !follows) score *= 0.3;
    if (passage.key.startsWith("h")) {
      const [number, part] = passage.key.slice(1).split("-");
      const spots = lines.get(Number(number));
      if (spots) {
        const why = part.startsWith("why"), line = Number(why ? part.slice(3) : part) - 1;
        // 問為什麼、問傳文時，彖傳和小象傳排前面。
        const reasons = /為什麼|為何|彖|小象|象傳|理由|原因/.test(question) ? 8 : 0;
        score += part === "read" ? 16 : part === "life" ? 10 : part === "tuan" ? 9 + reasons : part === "order" ? (/順序|後面|前面|接在|排在|排第|最後|第一個|序卦|下一卦|上一卦/.test(question) ? 28 : 2) : part === "contrast" ? (/雜卦|特色|一句話|差別|對比/.test(question) ? 24 : 1) : spots.includes(line) ? (why ? 19 + reasons : 26) : why ? 1 : 3;
      }
      // 問的是某一卦，就不要混進別卦的序卦與雜卦。
      else if (named.length && (part === "order" || part === "contrast")) score *= 0.15;
      // 「怎麼解卦」不是在問解卦這一卦。
      else if (number === "40" && question.includes("解卦")) score *= 0.2;
    } else if (passage.key.startsWith("g")) {
      const term = passage.part;
      if (term.length > 1 ? plain(question).includes(plain(term).trim()) : new RegExp(`(^|[「\\s])${term}([」\\s]|是什麼|是指|什麼意思|$)`).test(question)) score += 11;
    }
    if (here && page && /^(?:lesson|hexagram|topic)-/.test(page)) {
      // 問「這一課」「這個卦」，就只看這一課、這一卦；先列出一句話回答與重點。
      if (group(passage.page) !== group(page)) score *= 0.2;
      else score += passage.page === page ? 24 : /-(?:open|read)$/.test(passage.page) ? 21 : /-points$/.test(passage.page) ? 20 : 17;
    } else if (here && page && passage.page === page) score += 24;
    else if (words > 0 && page && group(passage.page) === group(page)) score += 1.5;
    return { passage, score };
  }).filter(({ score }) => score > 4).sort((a, b) => b.score - a.score);

  const best = scored[0]?.score ?? 0;
  const perPage = new Map<string, number>();
  return scored.filter(({ passage, score }) => {
    if (score < best * 0.34) return false;
    const used = perPage.get(passage.page) ?? 0;
    perPage.set(passage.page, used + 1);
    return used < 2;
  }).slice(0, limit).map(({ passage }) => passage);
}

/** 段落裡最相關的一句，給清單預覽用。 */
export function excerpt(passage: Passage, question: string): string {
  const words = pairs(plain(question).replace(filler, " "));
  const sentences = passage.text.match(/[^。！？]+[。！？」]*/g) ?? [passage.text];
  const score = (text: string) => { const body = plain(text); return words.filter((word) => body.includes(word)).length; };
  return sentences.reduce((best, sentence) => score(sentence) > score(best) ? sentence : best, sentences[0]).trim();
}
