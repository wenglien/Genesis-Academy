import { stageNames } from "./beginner-lessons";
import { codeOf, hexagrams, lessons } from "./content";

/** 首頁的「學習卦」：六個階段就是卦的六條線，由下往上。還沒學完是斷開的陰線，學完整個階段就接成陽線。
 *  照順序學，會依次經過坤、復、臨、泰、大壯、夬、乾，也就是十二消息卦裡陽氣漸長的那一半。 */
export type LearningLine = { name: string; lessons: number[]; done: number; whole: boolean };

const stages = [...new Set(lessons.map(({ stage }) => stage))].map((stage) => lessons.filter((lesson) => lesson.stage === stage).map(({ id }) => id));
const byCode = new Map(hexagrams.map(({ number }) => [codeOf(number), number]));
export const guaOf = (code: string) => byCode.get(code) ?? 2;

/** 從一條陽線都沒有，到六條都是陽線。 */
export const growth = Array.from({ length: 7 }, (_, count) => guaOf("1".repeat(count).padEnd(6, "0")));

export function learningGua(completed: number[]) {
  const lines = stages.map((ids, index): LearningLine => {
    const done = ids.filter((id) => completed.includes(id)).length;
    return { name: stageNames[index], lessons: ids, done, whole: done === ids.length };
  });
  /** 接下來要讀的那一課，在第幾條線上；全部學完是 null。 */
  const at = lines.findIndex(({ whole }) => !whole);
  const code = lines.map(({ whole }) => whole ? "1" : "0").join("");
  return {
    lines,
    now: guaOf(code),
    current: at < 0 ? null : at,
    nextLesson: at < 0 ? null : lines[at].lessons.find((id) => !completed.includes(id))!,
    /** 把這條線接起來之後，會變成哪一卦。 */
    becomes: at < 0 ? null : guaOf(lines.map(({ whole }, index) => whole || index === at ? "1" : "0").join("")),
  };
}
