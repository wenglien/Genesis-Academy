import { beginnerLessons } from "./beginner-lessons";
import { quizGroups } from "./content";
import { scenarios } from "./scenarios";

/** 學習進度。每一項都只會增加：完成的課、最佳成績、學習過的日子，所以兩份合併時不會有衝突。 */
export type Progress = {
  completed: number[];
  deeper: number[];
  quizBest: Record<number, number>;
  practiceBest: Record<number, number>;
  studyDays: number[];
};

export const emptyProgress: Progress = { completed: [], deeper: [], quizBest: {}, practiceBest: {}, studyDays: [] };

const QUESTIONS_PER_QUIZ = 6;
const whole = (value: unknown, low: number, high: number): value is number => Number.isInteger(value) && (value as number) >= low && (value as number) <= high;
const list = (value: unknown, low: number, high: number) => Array.isArray(value) ? [...new Set(value.filter((item) => whole(item, low, high)))].sort((a, b) => a - b) : [];
const scores = (value: unknown, low: number, high: number, best: number) => Object.fromEntries(Object.entries(typeof value === "object" && value !== null ? value : {}).filter(([key, score]) => whole(Number(key), low, high) && whole(score, 0, best))) as Record<number, number>;

/** 只留下看得懂的內容；瀏覽器裡或別人送來的資料都先經過這裡。日子以 1970 年起算的天數表示。 */
export function cleanProgress(value: unknown): Progress {
  const { completed, deeper, quizBest, practiceBest, studyDays } = (typeof value === "object" && value !== null ? value : {}) as Partial<Record<keyof Progress, unknown>>;
  return {
    completed: list(completed, 1, beginnerLessons.length),
    deeper: list(deeper, 1, beginnerLessons.length),
    quizBest: scores(quizBest, 0, quizGroups.length - 1, QUESTIONS_PER_QUIZ),
    practiceBest: scores(practiceBest, 1, scenarios.length, 3),
    studyDays: list(studyDays, 10_000, 60_000),
  };
}

const higher = (a: Record<number, number>, b: Record<number, number>) => {
  const merged = { ...a };
  for (const [key, score] of Object.entries(b)) merged[Number(key)] = Math.max(merged[Number(key)] ?? 0, score);
  return merged;
};
const union = (a: number[], b: number[]) => [...new Set([...a, ...b])].sort((left, right) => left - right);

/** 兩台裝置各學各的，合起來取完成較多、分數較高的。 */
export const mergeProgress = (a: Progress, b: Progress): Progress => ({
  completed: union(a.completed, b.completed),
  deeper: union(a.deeper, b.deeper),
  quizBest: higher(a.quizBest, b.quizBest),
  practiceBest: higher(a.practiceBest, b.practiceBest),
  studyDays: union(a.studyDays, b.studyDays),
});

export const hasProgress = ({ completed, deeper, quizBest, practiceBest, studyDays }: Progress) => Boolean(completed.length || deeper.length || studyDays.length || Object.keys(quizBest).length || Object.keys(practiceBest).length);
export const sameProgress = (a: Progress, b: Progress) => JSON.stringify(cleanProgress(a)) === JSON.stringify(cleanProgress(b));
