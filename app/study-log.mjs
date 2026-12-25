const DAY = 86_400_000;

/** 以使用者當地日期為準，不受時區與日光節約影響。 */
export const dayNumber = (date) => Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY);

export const dailyPick = (day, size) => ((day % size) + size) % size;

/** 今天還沒練習時，保留到昨天為止的連續天數。 */
export function streak(days, today) {
  const seen = new Set(days);
  let cursor = seen.has(today) ? today : today - 1;
  let count = 0;
  while (seen.has(cursor)) { count++; cursor--; }
  return count;
}
