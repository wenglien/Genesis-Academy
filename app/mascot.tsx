import { body, bodyBox } from "./mascot.mjs";

export type Mood = "hi" | "wink" | "joy" | "wow" | "calm";

/** 小點的全身，動作在 mascot.css。只是陪襯，螢幕閱讀器會略過，重要的話一定要另外寫成文字。
 *  談到生病、分手、不想活這類情境時不要放，會顯得不把對方的事當一回事。 */
export function Mascot({ mood, size }: { mood: Mood; size: number }) {
  return <svg className={`mascot is-${mood}`} viewBox={bodyBox} width={size} height={Math.round(size * 210 / 196)} aria-hidden="true" dangerouslySetInnerHTML={{ __html: body(mood) }} />;
}
