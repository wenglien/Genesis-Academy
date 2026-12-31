import { hexagrams } from "./content";

/** 占問日記的一則。id 是存進日記的時間（毫秒），updated 是最後修改的時間；日子用 1970 年起算的天數表示。 */
export type JournalEntry = {
  id: number;
  updated: number;
  question: string;
  /** 過去、現在、下一步各是第幾卦。 */
  cards: number[];
  /** AI 當時的解讀；沒有請 AI 解讀就是空的。 */
  reading: string;
  plan: string;
  /** 哪一天提醒回來看；null 是不提醒。 */
  remind: number | null;
  outcome: string;
};
/** 刪除之後只留下編號與時間，其他裝置才知道要一起刪掉。 */
export type JournalRow = JournalEntry | { id: number; updated: number; deleted: true };
export const isEntry = (row: JournalRow): row is JournalEntry => !("deleted" in row);

export const JOURNAL_LIMITS = { question: 500, reading: 8000, plan: 500, outcome: 2000 };
export const positions = ["過去", "現在", "下一步"];

const whole = (value: unknown, low: number, high: number): value is number => Number.isInteger(value) && (value as number) >= low && (value as number) <= high;
const words = (value: unknown, most: number) => typeof value === "string" ? value.slice(0, most) : "";

/** 只留下看得懂的內容；瀏覽器裡存的或別人送來的都先經過這裡。 */
export function cleanRow(value: unknown): JournalRow | null {
  const { id, updated, deleted, question, cards, reading, plan, remind, outcome } = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
  if (!whole(id, 1, 4e12) || !whole(updated, 1, 4e12)) return null;
  if (deleted === true) return { id, updated, deleted };
  if (!Array.isArray(cards) || cards.length !== 3 || !cards.every((card) => whole(card, 1, 64)) || !words(question, 1)) return null;
  return {
    id, updated, cards,
    question: words(question, JOURNAL_LIMITS.question), reading: words(reading, JOURNAL_LIMITS.reading), plan: words(plan, JOURNAL_LIMITS.plan),
    remind: whole(remind, 10_000, 60_000) ? remind : null, outcome: words(outcome, JOURNAL_LIMITS.outcome),
  };
}

/** 到了約好的日子，還沒寫下後來怎麼了。 */
export const isDue = ({ remind, outcome }: JournalEntry, today: number) => remind !== null && remind <= today && !outcome.trim();

/** 最常抽到的卦。只抽到一次的不算，剛開始用的時候就不會出現一長串。 */
export function frequentCards(entries: JournalEntry[]) {
  const times = new Map<number, number>();
  for (const card of entries.flatMap(({ cards }) => cards)) times.set(card, (times.get(card) ?? 0) + 1);
  return [...times].filter(([, count]) => count > 1).sort(([a, x], [b, y]) => y - x || a - b).slice(0, 3).map(([number, count]) => ({ number, count }));
}

const twoDigits = (value: number) => String(value).padStart(2, "0");
/** 用使用者當地的時間顯示。 */
export function dateOf(id: number) {
  const date = new Date(id);
  return { month: `${date.getFullYear()} 年 ${date.getMonth() + 1} 月`, day: `${date.getMonth() + 1} 月 ${date.getDate()} 日`, stamp: `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}` };
}

/** 匯出成一般文字檔，任何裝置都打得開。 */
export const journalText = (entries: JournalEntry[]) => entries.map(({ id, question, cards, reading, plan, outcome }) => [
  dateOf(id).stamp, `問：${question}`,
  cards.map((card, index) => `${positions[index]}：${hexagrams[card - 1].name}卦`).join("　"),
  ...reading ? [`AI 解讀：\n${reading}`] : [], ...plan ? [`我打算：${plan}`] : [], ...outcome ? [`後來：${outcome}`] : [],
].join("\n")).join("\n\n----------\n\n");
