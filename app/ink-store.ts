import type { Stroke } from "./ink";

/** 一頁一筆紀錄；at 用來分辨哪個分頁寫的比較新。 */
export type InkRecord = { id: string; strokes: Stroke[]; at: number };

const STORE = "pages";
let connection: Promise<IDBDatabase> | null = null;

function connect() {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("taiyi-book", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => database.close();
      database.onclose = () => { connection = null; };
      resolve(database);
    };
  });
  return connection;
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const attempt = async () => {
    const transaction = (await connect()).transaction(STORE, mode);
    return new Promise<T | undefined>((resolve, reject) => {
      const request = work(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request?.result);
      transaction.onabort = transaction.onerror = () => reject(transaction.error);
    });
  };
  try {
    return await attempt();
  } catch {
    // iPad 從背景回來時，舊連線可能已經失效；重新連線再試一次。
    connection = null;
    try { return await attempt(); } catch (error) { connection = null; throw error; }
  }
}

export const loadPages = async () => await run<InkRecord[]>("readonly", (store) => store.getAll()) ?? [];

export const savePages = (records: InkRecord[]) => run("readwrite", (store) => { for (const record of records) store.put(record); });
