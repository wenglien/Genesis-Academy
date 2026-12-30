import { applyChange, decodeStroke, encodeStroke, strokeId, type Stroke } from "./ink";
import { SYNC_LIMIT, type SyncChange, type SyncResponse } from "./sync-protocol";

/** 沒登入時用的筆記，與每個帳號的筆記分開放，換人登入才不會混在一起。 */
export const GUEST = "taiyi-book";
export const notebookOf = (userId: string | null) => userId ? `${GUEST}-${userId}` : GUEST;

/** at 每次內容改變都會變大，用來判斷手上的版本是不是最新。 */
export type InkRecord = { id: string; strokes: Stroke[]; at: number };
/** 裝置裡實際存的樣子：每一筆壓成一行字，並記著編號，存檔與同步都不必重算。舊版直接存 strokes。 */
type StoredPage = { id: string; at: number; data?: string[]; ids?: string[]; strokes?: Stroke[] };
/** pages 的摘要。at 與 syncedAt 不同，代表還有內容沒送上雲端。 */
type Head = { id: string; at: number; syncedAt: number };

const pack = ({ id, at, strokes }: InkRecord): StoredPage => ({ id, at, data: strokes.map(encodeStroke), ids: strokes.map(strokeId) });
/** 不還原筆跡，只取壓縮後的內容。 */
const linesOf = (page: StoredPage | undefined) => ({ data: page?.data ?? page?.strokes?.map(encodeStroke) ?? [], ids: page?.ids ?? page?.strokes?.map(strokeId) ?? [] });
const unpack = (page: StoredPage): InkRecord => ({ id: page.id, at: page.at, strokes: page.strokes ?? page.data?.flatMap((text, index) => decodeStroke(text, page.ids?.[index]) ?? []) ?? [] });

const connections = new Map<string, Promise<IDBDatabase>>();

function connect(name: string) {
  const existing = connections.get(name);
  if (existing) return existing;
  const opening = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(name, 3);
    request.onupgradeneeded = ({ oldVersion }) => {
      // 第 3 版只換了書頁的存法，讀的時候新舊都認得，不必搬資料。
      if (oldVersion >= 2) return;
      const database = request.result;
      const pages = oldVersion ? request.transaction!.objectStore("pages") : database.createObjectStore("pages", { keyPath: "id" });
      const heads = database.createObjectStore("heads", { keyPath: "id" });
      // known：雲端已經有哪些筆跡；state：同步到第幾號。
      database.createObjectStore("known");
      database.createObjectStore("state");
      pages.openCursor().onsuccess = ({ target }) => {
        const cursor = (target as IDBRequest<IDBCursorWithValue | null>).result;
        if (!cursor) return;
        heads.put({ id: cursor.value.id, at: cursor.value.at, syncedAt: 0 } satisfies Head);
        cursor.continue();
      };
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => { database.close(); connections.delete(name); };
      database.onclose = () => connections.delete(name);
      resolve(database);
    };
  });
  connections.set(name, opening);
  opening.catch(() => connections.delete(name));
  return opening;
}

const ask = <T>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

type Stores = { pages: IDBObjectStore; heads: IDBObjectStore; known: IDBObjectStore; state: IDBObjectStore };

/** 在同一個交易裡做完 work；中途失敗就全部不算。 */
async function run<T>(name: string, mode: IDBTransactionMode, work: (stores: Stores) => Promise<T>): Promise<T> {
  const attempt = async () => {
    const transaction = (await connect(name)).transaction(["pages", "heads", "known", "state"], mode);
    const finished = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error ?? new DOMException("aborted", "AbortError"));
    });
    const store = (id: string) => transaction.objectStore(id);
    try {
      const result = await work({ pages: store("pages"), heads: store("heads"), known: store("known"), state: store("state") });
      await finished;
      return result;
    } catch (error) {
      finished.catch(() => undefined);
      try { transaction.abort(); } catch { /* 已經結束 */ }
      throw error;
    }
  };
  try {
    return await attempt();
  } catch {
    // iPad 從背景回來時，舊連線可能已經失效；重新連線再試一次。
    connections.delete(name);
    return attempt();
  }
}

export const loadPages = (name: string) => run<InkRecord[]>(name, "readonly", async ({ pages }) => (await ask<StoredPage[]>(pages.getAll())).map(unpack));

/** 只拿比手上新的書頁；時間戳相同的不必再讀一次。 */
export const loadNewer = (name: string, seen: (id: string) => number) => run<InkRecord[]>(name, "readonly", async ({ pages, heads }) => {
  const newer = (await ask<Head[]>(heads.getAll())).filter(({ id, at }) => at !== seen(id));
  return (await Promise.all(newer.map(({ id }) => ask<StoredPage>(pages.get(id))))).map(unpack);
});

export type InkEdit = { id: string; from: Stroke[]; to: Stroke[]; seenAt: number };

/** 存的是「改了什麼」。別的分頁或同步剛好也寫了同一頁時，兩邊的筆跡都會留下。 */
export const saveEdits = (name: string, edits: InkEdit[]) => run<InkRecord[]>(name, "readwrite", ({ pages, heads }) => Promise.all(edits.map(async ({ id, from, to, seenAt }) => {
  const head = await ask<Head | undefined>(heads.get(id));
  const stored = head && head.at !== seenAt ? unpack(await ask<StoredPage>(pages.get(id))).strokes : null;
  const strokes = stored ? applyChange(stored, from, to) : head ? to : applyChange([], from, to);
  const at = Math.max(Date.now(), (head?.at ?? 0) + 1);
  await Promise.all([ask(pages.put(pack({ id, strokes, at }))), ask(heads.put({ id, at, syncedAt: head?.syncedAt ?? 0 } satisfies Head))]);
  return { id, strokes, at };
})));

const rescueKey = (name: string) => `taiyi-rescue-${name}`;

/** 網頁要關掉時，資料庫可能來不及寫完。先把還沒存的修改同步記在 localStorage，下次打開再補回去。 */
export function rescueEdits(name: string, edits: Pick<InkEdit, "id" | "from" | "to">[]) {
  const changes = edits.flatMap(({ id, from, to }) => {
    const before = new Set(from.map(strokeId)), after = new Set(to.map(strokeId));
    const added = to.filter((stroke) => !before.has(strokeId(stroke))).map(encodeStroke);
    const removed = from.filter((stroke) => !after.has(strokeId(stroke))).map(encodeStroke);
    return added.length || removed.length ? [{ id, added, removed }] : [];
  });
  try {
    if (changes.length) localStorage.setItem(rescueKey(name), JSON.stringify(changes)); else localStorage.removeItem(rescueKey(name));
  } catch { /* 放不下就只能靠資料庫那一份 */ }
}

/** 補回上次沒存完的修改；其實已經存好的，再補一次也不會重複。 */
export async function restoreRescued(name: string) {
  const saved = localStorage.getItem(rescueKey(name));
  if (!saved) return;
  const read = (texts: string[]) => texts.flatMap((text) => decodeStroke(text) ?? []);
  let changes: { id: string; added: string[]; removed: string[] }[] = [];
  try { changes = JSON.parse(saved); } catch { /* 內容壞了就放棄，不能擋住打開書本 */ }
  await saveEdits(name, changes.map(({ id, added, removed }) => ({ id, from: read(removed), to: read(added), seenAt: -1 })));
  localStorage.removeItem(rescueKey(name));
}

/** 登入後，把登入前寫的筆記搬進帳號；確定寫好才清掉原本那份。 */
export async function adoptGuestNotes(name: string) {
  if (name === GUEST) return;
  const guest = (await loadPages(GUEST)).filter(({ strokes }) => strokes.length);
  if (!guest.length) return;
  await saveEdits(name, guest.map(({ id, strokes }) => ({ id, from: [], to: strokes, seenAt: -1 })));
  // 搬的時候若又寫了新的，下次再搬；已經搬過的不會重複。
  await run(GUEST, "readwrite", async ({ pages, heads }) => {
    for (const { id, at } of guest) if ((await ask<Head>(heads.get(id)))?.at === at) await Promise.all([ask(pages.delete(id)), ask(heads.delete(id))]);
  });
}

type Outgoing = { change: SyncChange; ids: string[]; at: number; whole: boolean };

const collect = (name: string) => run(name, "readonly", async ({ pages, heads, known, state }) => {
  const cursor = await ask<number | undefined>(state.get("cursor")) ?? 0;
  const outgoing: Outgoing[] = [];
  let size = 0;
  let left = false;
  for (const head of await ask<Head[]>(heads.getAll())) {
    if (head.at === head.syncedAt) continue;
    if (size > SYNC_LIMIT) { left = true; break; }
    const page = linesOf(await ask<StoredPage>(pages.get(head.id)));
    const uploaded = new Set(await ask<string[] | undefined>(known.get(head.id)));
    const change: SyncChange = { page: head.id, added: [], removed: [] };
    const ids: string[] = [];
    let whole = true;
    for (const [index, id] of page.ids.entries()) {
      if (uploaded.delete(id)) continue;
      if (size > SYNC_LIMIT) { whole = false; left = true; break; }
      const text = page.data[index];
      size += text.length;
      change.added.push(text);
      ids.push(id);
    }
    // 整頁都比對過，剩下的才是真的被擦掉的。
    if (whole) change.removed.push(...uploaded);
    outgoing.push({ change, ids, at: head.at, whole });
  }
  return { cursor, outgoing, left };
});

/** 記下雲端收到了什麼，並把別台裝置的異動併進書頁。回傳書頁有沒有變。 */
const settle = (name: string, outgoing: Outgoing[], reply: SyncResponse) => run(name, "readwrite", async ({ pages, heads, known, state }) => {
  if (reply.reset) {
    await ask(known.clear());
    await ask(state.put(0, "cursor"));
    for (const head of await ask<Head[]>(heads.getAll())) await ask(heads.put({ ...head, syncedAt: 0 }));
    return false;
  }
  const sent = new Map(outgoing.map((item) => [item.change.page, item]));
  const incoming = groupRows(reply.rows);
  let changed = false;
  for (const id of new Set([...sent.keys(), ...incoming.keys()])) {
    const uploaded = new Set(await ask<string[] | undefined>(known.get(id)));
    const head = await ask<Head | undefined>(heads.get(id)) ?? { id, at: 0, syncedAt: 0 };
    const item = sent.get(id);
    if (item) {
      item.ids.forEach((stroke) => uploaded.add(stroke));
      item.change.removed.forEach((stroke) => uploaded.delete(stroke));
      if (item.whole) head.syncedAt = item.at;
    }
    const rows = incoming.get(id);
    if (rows) {
      const page = linesOf(await ask<StoredPage | undefined>(pages.get(id)));
      const own = new Set(page.ids);
      const erased = new Set<string>();
      const added: { id: string; data: string }[] = [];
      for (const row of rows) {
        // 這台裝置在等待回應時做的修改還沒送出，不能被較舊的雲端內容蓋掉，所以只處理雲端真正有變的筆跡。
        if (row.data === null) {
          if (uploaded.delete(row.id) && own.has(row.id)) erased.add(row.id);
        } else if (!uploaded.has(row.id)) {
          if (!decodeStroke(row.data)) continue;
          uploaded.add(row.id);
          if (!own.has(row.id)) added.push({ id: row.id, data: row.data });
        }
      }
      if (erased.size || added.length) {
        const kept = [...page.ids.map((stroke, index) => ({ id: stroke, data: page.data[index] })).filter((stroke) => !erased.has(stroke.id)), ...added];
        const clean = head.at === head.syncedAt;
        head.at = Math.max(Date.now(), head.at + 1);
        if (clean) head.syncedAt = head.at;
        await ask(pages.put({ id, at: head.at, data: kept.map(({ data }) => data), ids: kept.map((stroke) => stroke.id) } satisfies StoredPage));
        changed = true;
      }
    }
    if (head.at) await ask(heads.put(head));
    await ask(known.put([...uploaded], id));
  }
  await ask(state.put(reply.cursor, "cursor"));
  return changed;
});

function groupRows(rows: SyncResponse["rows"]) {
  const groups = new Map<string, SyncResponse["rows"]>();
  for (const row of rows) {
    const group = groups.get(row.page);
    if (group) group.push(row); else groups.set(row.page, [row]);
  }
  return groups;
}

/** 還有沒有內容沒送上雲端。 */
export const hasUnsynced = (name: string) => run(name, "readonly", async ({ heads }) => (await ask<Head[]>(heads.getAll())).some(({ at, syncedAt }) => at !== syncedAt));

export type SyncResult = "synced" | "offline" | "signed-out" | "failed";

/** 同一台裝置同時只有一個分頁在同步，否則會把對方剛寫的誤認成刪除。 */
export async function syncNotes(name: string, userId: string, onChange: () => void): Promise<SyncResult> {
  const work = async (): Promise<SyncResult> => {
    for (let round = 0; round < 500; round++) {
      const { cursor, outgoing, left } = await collect(name);
      let response: Response;
      try {
        response = await fetch("/api/notes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user: userId, cursor, changes: outgoing.map(({ change }) => change) }) });
      } catch {
        return "offline";
      }
      if (response.status === 401 || response.status === 409) return "signed-out";
      if (!response.ok) return "failed";
      const reply = await response.json() as SyncResponse;
      if (await settle(name, outgoing, reply)) onChange();
      if (!reply.more && !left) return "synced";
    }
    return "failed";
  };
  return navigator.locks ? await navigator.locks.request(`sync-${name}`, work) : work();
}

/** 登出時清掉這台裝置上的帳號筆記。 */
export async function forgetNotes(name: string) {
  (await connections.get(name)?.catch(() => null))?.close();
  connections.delete(name);
  localStorage.removeItem(rescueKey(name));
  await ask(indexedDB.deleteDatabase(name));
}
