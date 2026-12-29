import { hexagrams, trigrams } from "./content";

const trigramCode = new Map<string, string>(trigrams.map(({ name, code }) => [name, code]));
/** 由下往上的卦畫 → 卦序。 */
const numbers = new Map(hexagrams.map(({ number, lower, upper }) => [`${trigramCode.get(lower)}${trigramCode.get(upper)}`, number]));
const codes = new Map([...numbers].map(([code, number]) => [number, code]));

export type Relation = { kind: "綜卦" | "錯卦" | "互卦"; note: string; number: number };

/** 從同一個卦換三種角度看，各會看到哪一卦；和自己相同的不列。 */
export function relationsOf(number: number): Relation[] {
  const code = codes.get(number)!;
  const views = [
    { kind: "綜卦", note: "整個倒過來看", code: [...code].reverse().join("") },
    { kind: "錯卦", note: "陰陽全部相反", code: [...code].map((line) => line === "1" ? "0" : "1").join("") },
    { kind: "互卦", note: "藏在中間四爻裡", code: code.slice(1, 4) + code.slice(2, 5) },
  ] as const;
  return views.map(({ kind, note, code: view }) => ({ kind, note, number: numbers.get(view)! })).filter((item) => item.number !== number);
}
