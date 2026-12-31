import { beginnerLessons } from "./beginner-lessons";
import { glossary, hexagrams } from "./content";
import { topics } from "./yi-topics";

export type LessonPage = "open" | "points" | "example" | "check" | "why" | "text" | "walk" | "result" | "myths" | "tests" | "note" | "note-2";
export type BookPage =
  | { id: string; title: string; kind: "cover" | "preface" | "lessons" | "hexagrams" | "wish" | "topics" | "topics-note" | "back" }
  | { id: string; title: string; kind: "lesson"; lesson: number; part: LessonPage }
  | { id: string; title: string; kind: "hexagram"; hexagram: number; part: "read" | "lines" | "yao1" | "yao2" | "tuan" | "image" }
  | { id: string; title: string; kind: "topic"; topic: number; part: "read" | "more" }
  | { id: string; title: string; kind: "glossary"; from: number }
  | { id: string; title: string; kind: "order" | "contrast"; from: number };

const lessonPages: LessonPage[] = ["open", "points", "example", "check", "why", "text", "walk", "result", "myths", "tests", "note", "note-2"];
export const TERMS_PER_PAGE = 6;
/** 序卦傳一頁幾卦；雜卦傳一頁幾卦（兩兩一組）。 */
export const ORDER_PER_PAGE = 8;
export const CONTRAST_PER_PAGE = 16;

/** 筆記是跟著 id 保存的：可以增加書頁、調整順序，但已有的 id 不能改名。
 *  封面是第 0 頁，之後奇數在左、偶數在右；每一課、每一卦都從左頁開始。 */
export const bookPages: BookPage[] = [
  { id: "cover", title: "封面", kind: "cover" },
  { id: "preface", title: "這本書怎麼用", kind: "preface" },
  { id: "lessons", title: "目錄：十八課", kind: "lessons" },
  { id: "hexagrams", title: "目錄：六十四卦", kind: "hexagrams" },
  { id: "wish", title: "開卷筆記", kind: "wish" },
  ...beginnerLessons.flatMap(({ title }, index) => lessonPages.map((part): BookPage => ({ id: `lesson-${index + 1}-${part}`, title: `第 ${index + 1} 課 · ${title}`, kind: "lesson", lesson: index + 1, part }))),
  ...hexagrams.flatMap(({ number, name }) => (["read", "lines", "yao1", "yao2", "tuan", "image"] as const).map((part): BookPage => ({ id: `hexagram-${number}-${part}`, title: `第 ${number} 卦 · ${name}`, kind: "hexagram", hexagram: number, part }))),
  { id: "topics", title: "附錄 · 易學知識", kind: "topics" },
  { id: "topics-note", title: "附錄 · 易學知識", kind: "topics-note" },
  ...topics.flatMap(({ title }, index) => (["read", "more"] as const).map((part): BookPage => ({ id: `topic-${index + 1}-${part}`, title: `易學知識 · ${title}`, kind: "topic", topic: index + 1, part }))),
  ...Array.from({ length: Math.ceil(glossary.length / TERMS_PER_PAGE) }, (_, index): BookPage => ({ id: `glossary-${index + 1}`, title: "附錄 · 術語", kind: "glossary", from: index * TERMS_PER_PAGE })),
  ...Array.from({ length: 64 / ORDER_PER_PAGE }, (_, index): BookPage => ({ id: `order-${index + 1}`, title: "附錄 · 序卦傳", kind: "order", from: index * ORDER_PER_PAGE })),
  ...Array.from({ length: 64 / CONTRAST_PER_PAGE }, (_, index): BookPage => ({ id: `contrast-${index + 1}`, title: "附錄 · 雜卦傳", kind: "contrast", from: index * CONTRAST_PER_PAGE })),
  { id: "back", title: "封底", kind: "back" },
];

const pageIndex = new Map(bookPages.map((page, index) => [page.id, index]));
export const pageOf = (id: string) => pageIndex.get(id) ?? 0;
export const lessonPage = (id: number) => pageOf(`lesson-${id}-open`);
export const hexagramPage = (number: number) => pageOf(`hexagram-${number}-read`);
export const topicPage = (id: number) => pageOf(`topic-${id}-read`);

/** 攤開時看到的左右兩頁；沒有的那一側是 null。 */
export function spreadOf(index: number): [number | null, number | null] {
  if (index === 0) return [null, 0];
  const left = index % 2 ? index : index - 1;
  return [left, left + 1 < bookPages.length ? left + 1 : null];
}

/** 翻一次會到哪一頁；已經在頭尾時停在原處。 */
export function turnFrom(index: number, direction: 1 | -1, spread: boolean) {
  const [left, right] = spread ? spreadOf(index) : [index, index];
  const next = direction === 1 ? (right ?? left!) + 1 : spread ? (left ?? 0) - 2 : index - 1;
  if (next >= bookPages.length) return index;
  return Math.max(0, next);
}
