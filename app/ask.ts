import { bookPages, pageOf } from "./book-outline";
import { beginnerLessons } from "./beginner-lessons";
import { hexagrams } from "./content";
import { relationsOf } from "./hexagram-relations";
import { topics } from "./yi-topics";

/** 問小點：畫面和伺服器共用的規則。 */
export const QUESTION_LIMIT = 300;
export type AskTurn = { question: string; answer: string };
export type AskRequest = { question: string; page: string; before: AskTurn[] };
/** 伺服器用這個標頭告訴畫面：編號 [1]、[2] 各是書裡的哪一段。 */
export const PASSAGE_HEADER = "x-passages";

/** 提到不想活或傷害自己，就不查書也不問 AI，直接請對方找真的人。 */
export const needsCare = (text: string) => /自殺|自殘|輕生|想死|去死|不想活|活不下去|活著(?:也)?沒|結束(?:自己的?)?生命|傷害自己/.test(text);

/** 依照正翻開的那一頁，給三個可以直接問的問題。 */
export function suggestionsFor(id: string): string[] {
  const page = bookPages[pageOf(id)];
  if (page.kind === "lesson") {
    const lesson = beginnerLessons[page.lesson - 1];
    return ["這一課最重要的一件事是什麼？", `用生活的例子解釋「${lesson.words[0][0]}」`, page.part === "text" ? "這句原文每個字是什麼意思？" : "初學的人最容易弄錯哪裡？"];
  }
  if (page.kind === "hexagram") {
    const { name } = hexagrams[page.hexagram - 1];
    if (page.part === "yao1" || page.part === "yao2") return [`「${name}」${page.part === "yao1" ? "第二爻" : "第五爻"}可以用在工作上嗎？`, `「${name}」哪一條爻最需要小心？`, "為什麼要由下往上讀？"];
    if (page.part === "tuan") return [`「${name}」的彖傳在說什麼？`, "什麼是「剛中而應」？", "彖傳和卦辭有什麼不同？"];
    if (page.part === "image") return [`「${name}」哪一條爻最需要小心？`, "「位不當」是什麼意思？", "小象傳是誰寫的？"];
    const other = relationsOf(page.hexagram)[0];
    return [`「${name}」是在說什麼情況？`, `「${name}」六條線是怎麼走的？`, ...other ? [`「${name}」和「${hexagrams[other.number - 1].name}」有什麼關係？`] : []];
  }
  if (page.kind === "order" || page.kind === "contrast") { const { name } = hexagrams[page.from + 1]; return [`為什麼${name}卦接在${hexagrams[page.from].name}卦後面？`, "為什麼最後一卦是未濟？", "序卦傳和雜卦傳有什麼不同？"]; }
  if (page.kind === "topic") return [`用一句話說明「${topics[page.topic - 1].title.replace(/？$/, "")}」`, "這個說法有證據嗎？", "這對讀卦有什麼幫助？"];
  return ["陰陽有好壞之分嗎？", "一個卦要從哪裡開始讀？", "抽到不好的卦怎麼辦？"];
}

export type AnswerPart = string | { cite: number };
const declines = "我只陪讀易經";
/** 把回答拆成一段一段，並認出出處編號。AI 寫錯的編號直接拿掉。
 *  beyond 是書裡沒有、由 AI 自己補充的：在書裡一段都沒找到時，整個回答都算；反過來，有標出處的那一段就不算。 */
export function readAnswer(answer: string, sources: number): { parts: AnswerPart[]; beyond: boolean }[] {
  // 婉拒無關的問題不算補充。字是一個一個送來的，剛開始還看不出來時先不標。
  let beyond = sources === 0 && !answer.trim().startsWith(declines) && !declines.startsWith(answer.trim());
  return answer.split(/\n+/).map((line) => line.trim()).filter(Boolean).flatMap((line) => {
    // 書裡沒有、由 AI 補充的部分，另外標示。
    const start = line.search(/書裡沒寫到的部分[：:]?/);
    const pieces = start > 0 ? [line.slice(0, start).trim(), line.slice(start)] : [line];
    return pieces.filter(Boolean).flatMap((piece) => {
      if (/^書裡沒寫到的部分/.test(piece)) { beyond = true; piece = piece.replace(/^書裡沒寫到的部分[：:]?\s*/, ""); }
      const parts: AnswerPart[] = [];
      for (const part of piece.split(/([[［【]\s*\d+(?:\s*[,，、]\s*\d+)*\s*[\]］】])/)) {
        if (/^[[［【]\s*\d/.test(part)) for (const [number] of part.matchAll(/\d+/g)) { if (Number(number) >= 1 && Number(number) <= sources) parts.push({ cite: Number(number) }); }
        else if (part) parts.push(part);
      }
      return parts.length ? [{ parts, beyond: beyond && parts.every((part) => typeof part === "string") }] : [];
    });
  });
}
/** 回答真的用到哪幾段，照第一次出現的順序。 */
export const citedIn = (answer: string, sources: number) => [...new Set(readAnswer(answer, sources).flatMap(({ parts }) => parts.flatMap((part) => typeof part === "string" ? [] : [part.cite])))];
