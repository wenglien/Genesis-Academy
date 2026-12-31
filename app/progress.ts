import { beginnerLessons } from "./beginner-lessons";
import { quizGroups } from "./content";
import { scenarios } from "./scenarios";

/** 錯題複習的一題：[熟練度, 下次複習的日子, 最後作答的時間]。熟練度到 LEARNED 就記牢了，不再出現。規則見 review.ts。 */
export type ReviewMark = [level: number, due: number, at: number];
export const LEARNED = 4;

/** 學習進度。除了錯題複習，每一項都只會增加：完成的課、最佳成績、學習過的日子，所以兩份合併時不會有衝突。
 *  錯題複習看哪一次作答比較晚，就用哪一次的結果。 */
export type Progress = {
  completed: number[];
  deeper: number[];
  quizBest: Record<number, number>;
  practiceBest: Record<number, number>;
  studyDays: number[];
  review: Record<string, ReviewMark>;
};

export const emptyProgress: Progress = { completed: [], deeper: [], quizBest: {}, practiceBest: {}, studyDays: [], review: {} };

const QUESTIONS_PER_QUIZ = 6;
const whole = (value: unknown, low: number, high: number): value is number => Number.isInteger(value) && (value as number) >= low && (value as number) <= high;
const list = (value: unknown, low: number, high: number) => Array.isArray(value) ? [...new Set(value.filter((item) => whole(item, low, high)))].sort((a, b) => a - b) : [];
const scores = (value: unknown, low: number, high: number, best: number) => Object.fromEntries(Object.entries(typeof value === "object" && value !== null ? value : {}).filter(([key, score]) => whole(Number(key), low, high) && whole(score, 0, best))) as Record<number, number>;

const marks = (value: unknown): Record<string, ReviewMark> => Object.fromEntries(Object.entries(typeof value === "object" && value !== null ? value : {}).filter((entry): entry is [string, ReviewMark] => {
  const [key, mark] = entry;
  return /^(?:q\d{1,3}|c\d{1,2}|d\d{1,2}-\d)$/.test(key) && Array.isArray(mark) && mark.length === 3 && whole(mark[0], 0, LEARNED) && whole(mark[1], 0, 60_000) && whole(mark[2], 0, 4e12);
}).sort(([a], [b]) => a < b ? -1 : 1));

/** 只留下看得懂的內容；瀏覽器裡或別人送來的資料都先經過這裡。日子以 1970 年起算的天數表示。 */
export function cleanProgress(value: unknown): Progress {
  const { completed, deeper, quizBest, practiceBest, studyDays, review } = (typeof value === "object" && value !== null ? value : {}) as Partial<Record<keyof Progress, unknown>>;
  return {
    completed: list(completed, 1, beginnerLessons.length),
    deeper: list(deeper, 1, beginnerLessons.length),
    quizBest: scores(quizBest, 0, quizGroups.length - 1, QUESTIONS_PER_QUIZ),
    practiceBest: scores(practiceBest, 1, scenarios.length, 3),
    studyDays: list(studyDays, 10_000, 60_000),
    review: marks(review),
  };
}

const higher = (a: Record<number, number>, b: Record<number, number>) => {
  const merged = { ...a };
  for (const [key, score] of Object.entries(b)) merged[Number(key)] = Math.max(merged[Number(key)] ?? 0, score);
  return merged;
};
const union = (a: number[], b: number[]) => [...new Set([...a, ...b])].sort((left, right) => left - right);

const latest = (a: Progress["review"], b: Progress["review"]) => {
  const merged = { ...a };
  // 同一個時間點的兩筆不同時，取比較不熟的，寧可多複習一次。
  for (const [key, mark] of Object.entries(b)) { const now = merged[key]; if (!now || mark[2] > now[2] || (mark[2] === now[2] && mark[0] < now[0])) merged[key] = mark; }
  return merged;
};

/** 兩台裝置各學各的，合起來取完成較多、分數較高的。 */
export const mergeProgress = (a: Progress, b: Progress): Progress => ({
  completed: union(a.completed, b.completed),
  deeper: union(a.deeper, b.deeper),
  quizBest: higher(a.quizBest, b.quizBest),
  practiceBest: higher(a.practiceBest, b.practiceBest),
  studyDays: union(a.studyDays, b.studyDays),
  review: latest(a.review, b.review),
});

export const hasProgress = ({ completed, deeper, quizBest, practiceBest, studyDays, review }: Progress) => Boolean(completed.length || deeper.length || studyDays.length || Object.keys(review).length || Object.keys(quizBest).length || Object.keys(practiceBest).length);
export const sameProgress = (a: Progress, b: Progress) => JSON.stringify(cleanProgress(a)) === JSON.stringify(cleanProgress(b));
