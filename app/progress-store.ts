import { cleanProgress, hasProgress, mergeProgress, type Progress } from "./progress";

/** 沒登入時的進度，與每個帳號的進度分開放，換人登入才不會混在一起。 */
const keyOf = (userId: string | null) => userId ? `taiyi-progress-${userId}` : "taiyi-progress";
/** 舊版每一項各存一格，第一次打開時搬到同一格。 */
const legacy: Record<Exclude<keyof Progress, "review">, string> = { completed: "taiyi-completed", deeper: "taiyi-deeper", quizBest: "taiyi-quiz-best", practiceBest: "taiyi-practice-best", studyDays: "taiyi-study-days" };

function read(key: string): unknown {
  try { return JSON.parse(localStorage.getItem(key) ?? "null"); } catch { return null; }
}

export function writeProgress(userId: string | null, progress: Progress) {
  try { localStorage.setItem(keyOf(userId), JSON.stringify(progress)); } catch { /* 空間不足時，這次的進度只留在畫面上 */ }
}

/** 登入後，登入前累積的進度會一起放進帳號。 */
export function readProgress(userId: string | null): Progress {
  const old = cleanProgress(Object.fromEntries(Object.entries(legacy).map(([name, key]) => [name, read(key)])));
  const guest = mergeProgress(cleanProgress(read(keyOf(null))), old);
  const progress = userId ? mergeProgress(cleanProgress(read(keyOf(userId))), guest) : guest;
  if (!hasProgress(guest)) return progress;
  writeProgress(userId, progress);
  try {
    for (const key of Object.values(legacy)) localStorage.removeItem(key);
    if (userId) localStorage.removeItem(keyOf(null));
  } catch { /* 留著也不會重複計算 */ }
  return progress;
}

/** 和雲端互相補齊，回傳合併後的進度。沒有網路或登入過期時會丟出錯誤，裝置上的進度不受影響。 */
export async function syncProgress(userId: string): Promise<Progress> {
  const response = await fetch("/api/progress", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user: userId, progress: readProgress(userId) }) });
  if (!response.ok) throw new Error(`progress sync failed: ${response.status}`);
  const { progress } = await response.json() as { progress: unknown };
  // 等回應的時候可能又完成了一課，要和最新的內容合併。
  const merged = mergeProgress(readProgress(userId), cleanProgress(progress));
  writeProgress(userId, merged);
  return merged;
}

export function forgetProgress(userId: string) {
  localStorage.removeItem(keyOf(userId));
}

