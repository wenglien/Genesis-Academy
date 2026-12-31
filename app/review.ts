import { beginnerLessons } from "./beginner-lessons";
import { quizBank } from "./content";
import { deeperLessons } from "./deeper-lessons";
import { LEARNED, type Progress, type ReviewMark } from "./progress";

/** 錯題複習：答錯的題目隔天再考一次，答對就隔更久，連續答對四次算記牢。
 *  key 會存進帳號，所以題目只能接在最後面增加，不能調換順序：
 *  q 是綜合測驗、c 是每課小測、d 是深入的進階題。 */
export type ReviewQuestion = { key: string; from: string; lessonId: number; q: string; options: { text: string; feedback: string }[]; answer: number };

const TRY_AGAIN = "不是這個，再想一下。";
export const reviewQuestions = new Map<string, ReviewQuestion>([
  ...quizBank.map(({ q, options, answer, why, lessonId }, index): ReviewQuestion => ({ key: `q${index + 1}`, from: "綜合測驗", lessonId, q, answer, options: options.map((text, at) => ({ text, feedback: at === answer ? why : TRY_AGAIN })) })),
  ...beginnerLessons.map(({ check }, index): ReviewQuestion => ({ key: `c${index + 1}`, from: `第 ${index + 1} 課小測`, lessonId: index + 1, q: check.q, answer: check.answer, options: check.options.map((text, at) => ({ text, feedback: at === check.answer ? check.why : TRY_AGAIN })) })),
  ...deeperLessons.flatMap(({ tests }, index) => tests.map(({ q, options, answer }, at): ReviewQuestion => ({ key: `d${index + 1}-${at + 1}`, from: `第 ${index + 1} 課進階題`, lessonId: index + 1, q, answer, options }))),
].map((question) => [question.key, question]));

/** 熟練度 0、1、2、3 各隔幾天再考。 */
export const GAPS = [1, 3, 7, 21];
export const PER_SESSION = 3;

/** 作答之後的新紀錄；不必改變時是 null：第一次就答對的題目不進複習，還沒到日子的提早答對也不算。
 *  時間至少比上一次晚一點，裝置的時鐘不準時，新的作答才不會被舊的蓋掉。 */
export function nextMark(mark: ReviewMark | undefined, right: boolean, today: number, now: number): ReviewMark | null {
  const at = Math.max(now, (mark?.[2] ?? 0) + 1);
  if (!right) return [0, today + GAPS[0], at];
  if (!mark || mark[0] >= LEARNED || mark[1] > today) return null;
  const level = mark[0] + 1;
  return [level, level >= LEARNED ? 0 : today + GAPS[level], at];
}

type Marks = Progress["review"];
/** 測驗核對之後要記下哪些題目。 */
export const quizMarks = (review: Marks, results: { key: string; right: boolean }[], today: number, now: number) => Object.fromEntries(results.flatMap(({ key, right }) => { const mark = nextMark(review[key], right, today, now); return mark ? [[key, mark]] : []; }));

const active = (review: Marks) => Object.entries(review).filter(([key, [level]]) => level < LEARNED && reviewQuestions.has(key));
/** 今天該複習的題目，等最久的排前面。 */
export const dueKeys = (review: Marks, today: number) => active(review).filter(([, [, due]]) => due <= today).sort(([a, [, x]], [b, [, y]]) => x - y || (a < b ? -1 : 1)).map(([key]) => key);

export function reviewSummary(review: Marks, today: number) {
  const learning = active(review), waiting = learning.map(([, [, due]]) => due).filter((due) => due > today);
  return { due: learning.length - waiting.length, learning: learning.length, learned: Object.entries(review).filter(([key, [level]]) => level >= LEARNED && reviewQuestions.has(key)).length, next: waiting.length ? Math.min(...waiting) : null };
}

/** 選項每次換位置，才不會記成「答案是第一個」。同一題同一天的順序固定，畫面重畫也不會跳動。 */
export function shuffledOptions({ key, options, answer }: ReviewQuestion, today: number) {
  let seed = [...`${key}:${today}`].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7);
  const order = options.map((_, index) => index);
  for (let at = order.length - 1; at > 0; at--) {
    seed = (seed * 1_103_515_245 + 12_345) >>> 0;
    const to = (seed >>> 16) % (at + 1);
    [order[at], order[to]] = [order[to], order[at]];
  }
  return { options: order.map((index) => options[index]), answer: order.indexOf(answer) };
}
