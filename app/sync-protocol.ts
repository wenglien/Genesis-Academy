/** data 是 encodeStroke 的結果；null 代表這一筆已經擦掉。 */
export type SyncRow = { page: string; id: string; data: string | null };
export type SyncChange = { page: string; added: string[]; removed: string[] };
/** cursor 是這台裝置看到第幾號異動，0 代表全部都要。 */
export type SyncRequest = { user: string; cursor: number; changes: SyncChange[] };
export type SyncResponse = { cursor: number; rows: SyncRow[]; more: boolean; reset?: boolean };

/** 一次大約送出多少字，超過就分批。 */
export const SYNC_LIMIT = 900_000;
