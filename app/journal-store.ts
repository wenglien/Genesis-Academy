import { cleanRow, isEntry, type JournalEntry, type JournalRow } from "./journal";

/** 日記先存在裝置，登入後再和帳號互相補齊。dirty 是還沒送到帳號的，seq 是上次同步到哪裡。 */
type Saved = { seq: number; rows: JournalRow[]; dirty: number[] };
const keyOf = (userId: string | null) => userId ? `taiyi-journal-${userId}` : "taiyi-journal";
const PER_REQUEST = 40;

function open(key: string): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null") as Partial<Saved> | null;
    const rows = (Array.isArray(saved?.rows) ? saved.rows : []).flatMap((row) => cleanRow(row) ?? []);
    const known = new Set(rows.map(({ id }) => id));
    return { seq: Number.isInteger(saved?.seq) ? saved!.seq! : 0, rows, dirty: (Array.isArray(saved?.dirty) ? saved.dirty : []).filter((id) => known.has(id)) };
  } catch { return { seq: 0, rows: [], dirty: [] }; }
}
const store = (key: string, saved: Saved) => localStorage.setItem(key, JSON.stringify(saved));
const put = (rows: JournalRow[], row: JournalRow) => [...rows.filter(({ id }) => id !== row.id), row];
const newestFirst = (rows: JournalRow[]) => rows.filter(isEntry).sort((a, b) => b.id - a.id);

/** 登入後，登入前存的日記會一起放進帳號。 */
function current(userId: string | null): Saved {
  const mine = open(keyOf(userId));
  if (!userId) return mine;
  const guest = open(keyOf(null)).rows.filter(isEntry);
  if (!guest.length) return mine;
  for (const row of guest) if (!mine.rows.some(({ id }) => id === row.id)) { mine.rows.push(row); mine.dirty.push(row.id); }
  store(keyOf(userId), mine);
  localStorage.removeItem(keyOf(null));
  return mine;
}

export function readJournal(userId: string | null): JournalEntry[] {
  try { return newestFirst(current(userId).rows); } catch { return newestFirst(open(keyOf(userId)).rows); }
}

/** 每次都先讀最新的再改，兩個分頁同時開著也不會互相蓋掉。裝置空間不足時會丟出錯誤。 */
function change(userId: string | null, row: JournalRow) {
  const saved = current(userId);
  const before = saved.rows.find(({ id }) => id === row.id);
  // 這台裝置的時鐘可能比較慢，修改的時間至少要比上一版晚。
  const next = { ...row, updated: Math.max(row.updated, (before?.updated ?? 0) + 1) };
  // 沒登入時沒有別的裝置要通知，刪除就直接拿掉。
  const rows = userId || isEntry(next) ? put(saved.rows, next) : saved.rows.filter(({ id }) => id !== next.id);
  store(keyOf(userId), { ...saved, rows, dirty: userId ? [...new Set([...saved.dirty, next.id])] : [] });
  return newestFirst(rows);
}
export const saveEntry = (userId: string | null, entry: JournalEntry) => change(userId, { ...entry, updated: Date.now() });
export const removeEntry = (userId: string | null, id: number) => change(userId, { id, updated: Date.now(), deleted: true });

/** 和雲端互相補齊。沒有網路或登入過期時會丟出錯誤，裝置上的日記不受影響。 */
export async function syncJournal(userId: string): Promise<JournalEntry[]> {
  for (let round = 0; round < 200; round++) {
    const before = current(userId);
    const sent = before.rows.filter(({ id }) => before.dirty.includes(id)).slice(0, PER_REQUEST);
    const response = await fetch("/api/journal", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user: userId, since: before.seq, changes: sent }) });
    if (!response.ok) throw new Error(`journal sync failed: ${response.status}`);
    const { seq, rows: incoming, more } = await response.json() as { seq: number; rows: unknown[]; more: boolean };
    // 等回應的時候可能又改了一則，要和最新的內容合併。
    const now = current(userId);
    let { rows, dirty } = now;
    // 送出去之後沒有再改過的，就以雲端的版本為準（時鐘快太多時，雲端會修正時間）。
    const settled = new Set(sent.filter(({ id, updated }) => rows.find((row) => row.id === id)?.updated === updated).map(({ id }) => id));
    dirty = dirty.filter((id) => !settled.has(id));
    for (const row of incoming.flatMap((value) => cleanRow(value) ?? [])) {
      const mine = rows.find(({ id }) => id === row.id);
      if (mine && mine.updated > row.updated && !settled.has(row.id)) continue;
      rows = put(rows, row);
      dirty = dirty.filter((id) => id !== row.id);
    }
    // 已經通知過雲端的刪除，就不用再留著。
    rows = rows.filter((row) => isEntry(row) || dirty.includes(row.id));
    store(keyOf(userId), { seq, rows, dirty });
    if (!more && !dirty.length) return newestFirst(rows);
  }
  return readJournal(userId);
}

export function forgetJournal(userId: string) {
  localStorage.removeItem(keyOf(userId));
}
/** 別的分頁改了日記時，用這個判斷要不要重讀。 */
export const isJournalKey = (key: string | null) => key === null || key.startsWith("taiyi-journal");
