import { accounts } from "../../auth";
import { bookPages } from "../../book-outline";
import { decodeStroke, strokeId } from "../../ink";
import { SYNC_LIMIT, type SyncRequest, type SyncResponse, type SyncRow } from "../../sync-protocol";

const pageIds = new Set(bookPages.map(({ id }) => id));
// Vercel 一次最多傳 4.5 MB，留一些空間。
const REPLY_LIMIT = 2_000_000;

/** 把請求轉成每一筆的最後狀態；有任何一項看不懂就整份拒絕。 */
function readChanges(body: SyncRequest): SyncRow[] | null {
  if (!Array.isArray(body?.changes) || !Number.isSafeInteger(body.cursor) || body.cursor < 0) return null;
  const rows = new Map<string, SyncRow>();
  for (const change of body.changes) {
    if (!pageIds.has(change?.page) || !Array.isArray(change.added) || !Array.isArray(change.removed)) return null;
    for (const id of change.removed) {
      if (typeof id !== "string" || !/^[0-9a-z]{1,40}$/.test(id)) return null;
      rows.set(`${change.page}/${id}`, { page: change.page, id, data: null });
    }
    for (const data of change.added) {
      const stroke = typeof data === "string" ? decodeStroke(data) : null;
      if (!stroke) return null;
      const id = strokeId(stroke);
      rows.set(`${change.page}/${id}`, { page: change.page, id, data });
    }
  }
  return [...rows.values()];
}

/** 收下這台裝置的異動，並回傳它還沒看過的異動。 */
export async function POST(request: Request) {
  const ready = accounts();
  if (!ready) return Response.json({ error: "帳號功能尚未啟用。" }, { status: 503 });
  // 只收 JSON，別的網站就無法用表單冒名送出。
  if (!request.headers.get("content-type")?.startsWith("application/json")) return Response.json({ error: "請求格式不正確。" }, { status: 415 });
  const session = await ready.auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ error: "請先登入。" }, { status: 401 });
  const userId = session.user.id;

  const text = await request.text();
  if (text.length > SYNC_LIMIT * 2) return Response.json({ error: "一次送出的筆記太多。" }, { status: 413 });
  let body: SyncRequest;
  try { body = JSON.parse(text); } catch { return Response.json({ error: "請求格式不正確。" }, { status: 400 }); }
  // 換帳號的瞬間，不能把前一個人的筆記存進來。
  if (body?.user !== userId) return Response.json({ error: "登入的帳號已經改變。" }, { status: 409 });
  const rows = readChanges(body);
  if (!rows) return Response.json({ error: "筆記內容不正確。" }, { status: 400 });

  const client = await ready.pool.connect();
  try {
    await client.query("begin");
    let seq = Number((await client.query("select seq from book_state where user_id = $1", [userId])).rows[0]?.seq ?? 0);
    // 這台裝置看過的編號比資料庫還新，代表資料庫換過了：請它從頭比對，把筆記補回來。
    if (body.cursor > seq) {
      await client.query("rollback");
      return Response.json({ cursor: 0, rows: [], more: true, reset: true } satisfies SyncResponse);
    }
    let cursor = body.cursor;
    if (rows.length) {
      const next = Number((await client.query("insert into book_state (user_id, seq) values ($1, 1) on conflict (user_id) do update set seq = book_state.seq + 1 returning seq", [userId])).rows[0].seq);
      await client.query(`insert into book_strokes (user_id, page, id, data, seq, ord)
        select $1, page, id, data, $2, ord from unnest($3::text[], $4::text[], $5::text[]) with ordinality as sent (page, id, data, ord)
        on conflict (user_id, page, id) do update set data = excluded.data, seq = excluded.seq, ord = excluded.ord
        where (book_strokes.data is null) <> (excluded.data is null)`, [userId, next, rows.map(({ page }) => page), rows.map(({ id }) => id), rows.map(({ data }) => data)]);
      // 中間沒有別台裝置寫入，就不必把剛收到的再傳回去。
      if (next === cursor + 1) cursor = next;
      seq = next;
    }
    let found: SyncRow[] = [];
    if (cursor < seq) {
      const sizes = (await client.query("select seq, sum(coalesce(length(data), 0) + 60) as size from book_strokes where user_id = $1 and seq > $2 and seq <= $3 group by seq order by seq limit 5000", [userId, cursor, seq])).rows;
      let upto = seq;
      let total = 0;
      for (const [index, group] of sizes.entries()) {
        total += Number(group.size);
        if (index && total > REPLY_LIMIT) { upto = Number(sizes[index - 1].seq); break; }
        if (index === 4999) upto = Number(group.seq);
      }
      found = (await client.query("select page, id, data from book_strokes where user_id = $1 and seq > $2 and seq <= $3 order by seq, ord", [userId, cursor, upto])).rows;
      cursor = upto;
    }
    await client.query("commit");
    return Response.json({ cursor, rows: found, more: cursor < seq } satisfies SyncResponse);
  } catch (error) {
    await client.query("rollback").catch(() => undefined);
    console.error("notes sync failed", error);
    return Response.json({ error: "暫時無法同步。" }, { status: 500 });
  } finally {
    client.release();
  }
}
